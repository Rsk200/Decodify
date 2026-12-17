import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { MAX_LIVES_CAP } from '@/models/lifeModel';
import { save } from '@/systems/SaveManager';
import { Panel } from '@/views/ui/components/Panel';
import { UI_COLORS, paintMetalText } from '@/views/ui/theme';

const pts = (list: ReadonlyArray<readonly [number, number]>): Phaser.Math.Vector2[] =>
  list.map(([x, y]) => new Phaser.Math.Vector2(x, y));

/** Dark glass plate with a chamfered outer edge, shared by every HUD cluster. */
export function drawHudPlate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  accent = 0xc9974a,
): void {
  const c = Math.min(12, h * 0.4);
  const shape = pts([
    [x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c],
  ]);
  g.fillStyle(0x000000, 0.28).fillPoints(shape.map((p) => new Phaser.Math.Vector2(p.x, p.y + 3)), true);
  g.fillStyle(0x0b0919, 0.74).fillPoints(shape, true);
  g.lineStyle(1.4, accent, 0.75).strokePoints(shape, true);
}

/** HeartBar (`§5.2` & `§10.1`): life crystals with empty sockets up to the cap of five. */
export class HeartBar extends Phaser.GameObjects.Container {
  private hearts: Phaser.GameObjects.Image[] = [];
  private shown = -1;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    for (let i = 0; i < MAX_LIVES_CAP; i++) {
      const h = scene.add.image(i * 24 + 10, 0, TEX.lifeFull);
      this.hearts.push(h);
      this.add(h);
    }
    this.setScrollFactor(0).setDepth(DEPTH.hud);
    scene.add.existing(this);
  }

  updateLives(lives: number, baselineMax = 3): void {
    const slots = Math.max(baselineMax, lives);
    const before = this.shown;
    this.shown = lives;
    this.hearts.forEach((h, i) => {
      h.setTexture(i < lives ? TEX.lifeFull : TEX.lifeEmpty).setAlpha(i < slots ? 1 : 0.25);
      const changed = before >= 0 && i >= Math.min(before, lives) && i < Math.max(before, lives);
      if (changed && !save.settings.reducedMotion) {
        this.scene.tweens.add({ targets: h, scale: { from: 1.8, to: 1 }, duration: 320, ease: 'Back.easeOut' });
      }
    });
  }
}

/** CheckpointPips (`§5.5`): one gem per shrine, lit as they activate. */
export class CheckpointPips extends Phaser.GameObjects.Container {
  private gems: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    this.gems = scene.add.graphics();
    this.add(this.gems);
    this.setScrollFactor(0).setDepth(DEPTH.hud);
    scene.add.existing(this);
  }

  updatePips(total: number, activeIndex: number): void {
    const g = this.gems.clear();
    const gap = 24;
    const x0 = -((total - 1) * gap) / 2;
    if (total > 1) g.lineStyle(1.4, 0xc9974a, 0.6).lineBetween(x0, 0, -x0, 0);
    for (let i = 0; i < total; i++) {
      const x = x0 + i * gap;
      const lit = i <= activeIndex;
      const gem = (s: number) => pts([[x, -s], [x + s, 0], [x, s], [x - s, 0]]);
      if (lit) g.fillStyle(UI_COLORS.crystalCyan, 0.25).fillPoints(gem(11), true);
      g.fillStyle(lit ? UI_COLORS.crystalCyan : 0x0b0919, 1).fillPoints(gem(6), true);
      g.lineStyle(1.4, lit ? 0xffffff : 0xc9974a, 1).strokePoints(gem(6), true);
    }
  }
}

/** AbilitySlot (`§5.2` & `§5.5`): medallion with power icon, cooldown sweep and key cap. */
export class AbilitySlot extends Phaser.GameObjects.Container {
  private plate: Phaser.GameObjects.Graphics;
  private sweep: Phaser.GameObjects.Graphics;
  private icon: Phaser.GameObjects.Image;
  private ready: Phaser.GameObjects.Image;
  private glyphText: Phaser.GameObjects.Text;
  private cooling = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly radius = 23,
  ) {
    super(scene, x, y);
    this.plate = scene.add.graphics();
    this.icon = scene.add.image(0, 0, 'ico-slash').setScale((radius / 23) * 0.95);
    this.sweep = scene.add.graphics();
    this.ready = scene.add.image(0, 0, TEX.fxRing).setScale(0.2).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.glyphText = scene.add
      .text(0, radius + 4, '', {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffe6a8',
        backgroundColor: '#0b0919e6',
        padding: { x: 5, y: 0 },
      })
      .setOrigin(0.5);
    this.add([this.plate, this.icon, this.sweep, this.ready, this.glyphText]);
    this.setScrollFactor(0).setDepth(DEPTH.hud);
    scene.add.existing(this);
  }

  configure(glyph: string, iconKey: string, accent: number, unlocked = true): void {
    this.setVisible(unlocked);
    this.glyphText.setText(glyph);
    this.icon.setTexture(iconKey);
    this.ready.setTint(accent);
    const r = this.radius;
    this.plate.clear();
    this.plate.fillStyle(0x000000, 0.35).fillCircle(0, 3, r + 1);
    this.plate.fillStyle(0x0b0919, 0.86).fillCircle(0, 0, r);
    this.plate.fillStyle(accent, 0.16).fillCircle(0, 0, r - 3);
    this.plate.lineStyle(2.4, 0xc9974a, 1).strokeCircle(0, 0, r);
    this.plate.lineStyle(1.2, accent, 0.9).strokeCircle(0, 0, r - 3.5);
  }

  setCooldownRatio(remaining: number): void {
    this.sweep.clear();
    if (remaining <= 0.01) {
      if (this.cooling) {
        this.cooling = false;
        this.icon.setAlpha(1);
        if (!save.settings.reducedMotion) {
          this.ready.setScale(0.2).setAlpha(0.9);
          this.scene.tweens.add({ targets: this.ready, scale: 0.85, alpha: 0, duration: 260 });
        }
      }
      return;
    }
    this.cooling = true;
    this.icon.setAlpha(0.45);
    this.sweep.fillStyle(0x05040c, 0.7);
    this.sweep.slice(0, 0, this.radius - 3, -Math.PI / 2, -Math.PI / 2 - Math.PI * 2 * Math.min(1, remaining), true);
    this.sweep.fillPath();
  }
}

/** Live combat chain: multiplier, hit count and a draining timer bar. */
export class ComboMeter extends Phaser.GameObjects.Container {
  private mult: Phaser.GameObjects.Text;
  private hits: Phaser.GameObjects.Text;
  private bar: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, x = GAME.WIDTH - 24, y = 92) {
    super(scene, x, y);
    this.mult = scene.add
      .text(0, 0, '×2', { fontFamily: GAME.DISPLAY_FONT, fontSize: '40px', fontStyle: '900', color: '#ffd36b', stroke: '#150b22', strokeThickness: 7 })
      .setOrigin(1, 0.5);
    this.hits = scene.add
      .text(0, 28, '', { fontFamily: GAME.FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffffff', stroke: '#150b22', strokeThickness: 4, letterSpacing: 2 })
      .setOrigin(1, 0.5);
    this.bar = scene.add.rectangle(0, 44, 92, 3, UI_COLORS.gold).setOrigin(1, 0.5);
    this.add([this.mult, this.hits, this.bar]);
    this.setScrollFactor(0).setDepth(DEPTH.hud).setVisible(false);
    scene.add.existing(this);
  }

  show(count: number, multiplier: number, windowMs: number): void {
    this.scene.tweens.killTweensOf([this, this.mult, this.bar]);
    if (count < 2) {
      if (this.visible) {
        this.scene.tweens.add({ targets: this, alpha: 0, duration: 200, onComplete: () => this.setVisible(false) });
      }
      return;
    }
    this.setVisible(true).setAlpha(1);
    const colors = ['#ffffff', '#ffe6a8', '#ffb347', '#ff7a5a'];
    this.mult.setText(`×${multiplier}`).setColor(colors[Math.min(3, multiplier - 1)]);
    this.hits.setText(`${count} HITS`);
    this.bar.scaleX = 1;
    this.scene.tweens.add({ targets: this.bar, scaleX: 0, duration: windowMs });
    if (!save.settings.reducedMotion) {
      this.scene.tweens.add({ targets: this.mult, scale: { from: 1.45, to: 1 }, duration: 180, ease: 'Back.easeOut' });
    }
  }
}

/** HintBubble (`§5.2`, `§11`, `§15`): Pip's corner companion card with optional `✦` AI badge. */
export class HintBubble extends Phaser.GameObjects.Container {
  private header: Phaser.GameObjects.Text;
  private bodyText: Phaser.GameObjects.Text;
  private hideTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, x = GAME.WIDTH - 196, y = 190) {
    super(scene, x, y);
    const panel = new Panel(scene, 0, 0, 360, 84, { accent: UI_COLORS.crystalCyan, alpha: 0.9 });
    scene.children.remove(panel);
    const portrait = scene.add.image(-146, 0, 'portrait-pip').setScale(1.35);
    this.header = scene.add
      .text(-112, -32, '', { fontFamily: GAME.FONT, fontSize: '13px', fontStyle: 'bold', color: UI_COLORS.crystalCyanHex })
      .setOrigin(0, 0);
    this.bodyText = scene.add
      .text(-112, -14, '', { fontFamily: GAME.FONT, fontSize: '16px', color: UI_COLORS.textHex, wordWrap: { width: 276 }, lineSpacing: -1 })
      .setOrigin(0, 0);
    this.add([panel, portrait, this.header, this.bodyText]);
    this.setScrollFactor(0).setDepth(DEPTH.hud + 5).setVisible(false);
    scene.add.existing(this);
  }

  showHint(text: string, tier: 1 | 2 | 3, fromAi: boolean): void {
    this.hideTimer?.remove(false);
    this.scene.tweens.killTweensOf(this);
    this.header.setText(`PIP · TIER ${tier} HINT${fromAi ? ' ✦' : ''}   [H] dismiss`);
    this.bodyText.setText(text);
    this.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 180 });
    this.hideTimer = this.scene.time.delayedCall(6000, () => this.dismiss());
  }

  dismiss(): void {
    this.hideTimer?.remove(false);
    if (!this.visible) return;
    this.scene.tweens.add({ targets: this, alpha: 0, duration: 200, onComplete: () => this.setVisible(false) });
  }
}

/** BossHealthBar (`§12.2`): Umbra's life with a trailing damage ghost and phase studs. */
export class BossHealthBar extends Phaser.GameObjects.Container {
  private fill: Phaser.GameObjects.Graphics;
  private titleText: Phaser.GameObjects.Text;
  private readonly barWidth = 460;
  private ratio = 1;
  private ghost = { r: 1 };

  constructor(scene: Phaser.Scene, x = GAME.WIDTH / 2, y = GAME.HEIGHT - 30) {
    super(scene, x, y);
    const w = this.barWidth / 2;
    const frame = scene.add.graphics();
    const shell = (k: number) => pts([[-w - 12 - k, 0], [-w - k, -8 - k], [w + k, -8 - k], [w + 12 + k, 0], [w + k, 8 + k], [-w - k, 8 + k]]);
    frame.fillStyle(0x000000, 0.4).fillPoints(shell(5), true);
    frame.fillStyle(0x0b0919, 0.94).fillPoints(shell(2), true);
    frame.lineStyle(1.8, 0xc9974a, 1).strokePoints(shell(2), true);
    this.fill = scene.add.graphics();
    const studs = scene.add.graphics();
    for (const sx of [-w / 3, w / 3]) {
      studs.fillStyle(0xffd36b, 1).fillPoints(pts([[sx, -12], [sx + 4, 0], [sx, 12], [sx - 4, 0]]), true);
    }
    this.titleText = scene.add
      .text(0, -24, '', { fontFamily: GAME.DISPLAY_FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffd9a0', stroke: '#150b22', strokeThickness: 5, letterSpacing: 2 })
      .setOrigin(0.5);
    this.add([frame, this.fill, studs, this.titleText]);
    this.setScrollFactor(0).setDepth(DEPTH.hud + 2).setVisible(false);
    scene.add.existing(this);
  }

  updateBoss(hp: number, maxHp: number, phase: 1 | 2 | 3, name: string, visible: boolean): void {
    this.setVisible(visible);
    if (!visible) return;
    this.ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    this.titleText.setText(`${name.toUpperCase()}  ·  ${['I', 'II', 'III'][phase - 1]}`);
    this.scene.tweens.killTweensOf(this.ghost);
    this.scene.tweens.add({ targets: this.ghost, r: this.ratio, duration: 520, delay: 260, onUpdate: () => this.redraw() });
    this.redraw();
  }

  private redraw(): void {
    const g = this.fill.clear();
    const x0 = -this.barWidth / 2;
    if (this.ghost.r > this.ratio) g.fillStyle(0xffe6a8, 0.9).fillRect(x0, -6, this.barWidth * this.ghost.r, 12);
    g.fillStyle(0xb0133f, 1).fillRect(x0, -6, this.barWidth * this.ratio, 12);
    g.fillStyle(0xff4d74, 1).fillRect(x0, -6, this.barWidth * this.ratio, 5);
  }
}

/** Letterboxed name card for a boss entrance. */
export function showBossTitle(scene: Phaser.Scene, name: string, title: string): void {
  const { WIDTH: w, HEIGHT: h } = GAME;
  const layer = scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH.hud + 8);
  const top = scene.add.rectangle(0, -54, w, 54, 0x05040c).setOrigin(0);
  const bottom = scene.add.rectangle(0, h, w, 54, 0x05040c).setOrigin(0);
  const big = paintMetalText(
    scene.add.text(w / 2, h / 2 + 112, name, { fontFamily: GAME.DISPLAY_FONT, fontSize: '72px', fontStyle: '900', letterSpacing: 12 }).setOrigin(0.5),
    ['#ffe3ee', '#ff8aa4', '#c4163f', '#ff9ab0', '#5a0c24'],
  );
  const sub = scene.add
    .text(w / 2, h / 2 + 164, title.toUpperCase(), { fontFamily: GAME.FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffd9a0', letterSpacing: 8, stroke: '#150b22', strokeThickness: 5 })
    .setOrigin(0.5);
  layer.add([top, bottom, big, sub]);
  layer.each((o: Phaser.GameObjects.Image) => o.setScrollFactor(0));
  scene.tweens.add({ targets: top, y: 0, duration: 260, ease: 'Cubic.easeOut' });
  scene.tweens.add({ targets: bottom, y: h - 54, duration: 260, ease: 'Cubic.easeOut' });
  scene.tweens.add({ targets: [big, sub], alpha: { from: 0, to: 1 }, duration: 300, delay: 120 });
  if (!save.settings.reducedMotion) {
    scene.tweens.add({ targets: big, scale: { from: 1.5, to: 1 }, duration: 420, delay: 120, ease: 'Cubic.easeOut' });
  }
  scene.tweens.add({ targets: layer, alpha: 0, duration: 340, delay: 2300, onComplete: () => layer.destroy() });
}
