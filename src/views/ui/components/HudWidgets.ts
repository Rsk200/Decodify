import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { MAX_LIVES_CAP } from '@/models/lifeModel';
import { UI_COLORS } from '@/views/ui/theme';

/**
 * HeartBar (`§5.2` & `§10.1`): renders current hearts plus empty slots up to cap 5.
 */
export class HeartBar extends Phaser.GameObjects.Container {
  private hearts: Phaser.GameObjects.Text[] = [];

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    for (let i = 0; i < MAX_LIVES_CAP; i++) {
      const h = scene.add
        .text(i * 22, 0, '♥', {
          fontFamily: GAME.FONT,
          fontSize: '20px',
          color: UI_COLORS.dangerHex,
        })
        .setOrigin(0, 0.5)
        .setShadow(0, 2, '#000000aa', 3);
      this.hearts.push(h);
      this.add(h);
    }
    this.setScrollFactor(0).setDepth(DEPTH.hud);
    scene.add.existing(this);
  }

  updateLives(lives: number, baselineMax = 3): void {
    const shownSlots = Math.max(baselineMax, lives);
    this.hearts.forEach((h, idx) => {
      if (idx < lives) {
        h.setText('♥').setColor(UI_COLORS.dangerHex).setAlpha(1);
      } else if (idx < shownSlots) {
        h.setText('♡').setColor(UI_COLORS.mutedHex).setAlpha(0.8);
      } else {
        // Life cap marker up to 5 (§5.5)
        h.setText('·').setColor(UI_COLORS.mutedHex).setAlpha(0.45);
      }
    });
  }
}

/**
 * CheckpointPips (`§5.5`): renders `◇◇◇` filling to `◆` as shrines activate.
 */
export class CheckpointPips extends Phaser.GameObjects.Container {
  private label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    this.label = scene.add
      .text(0, 0, '', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: UI_COLORS.crystalCyanHex,
      })
      .setOrigin(0.5);
    this.add(this.label);
    this.setScrollFactor(0).setDepth(DEPTH.hud);
    scene.add.existing(this);
  }

  updatePips(total: number, activeIndex: number): void {
    if (total <= 0) {
      this.label.setText('');
      return;
    }
    const chars: string[] = [];
    for (let i = 0; i < total; i++) {
      chars.push(i <= activeIndex ? '◆' : '◇');
    }
    this.label.setText(chars.join(' '));
  }
}

/**
 * AbilitySlot (`§5.2` & `§5.5`): key/gamepad glyph + radial cooldown arc + label.
 */
export class AbilitySlot extends Phaser.GameObjects.Container {
  private box: Phaser.GameObjects.Rectangle;
  private arc: Phaser.GameObjects.Graphics;
  private glyphText: Phaser.GameObjects.Text;
  private nameText: Phaser.GameObjects.Text;
  private accent: number;

  constructor(scene: Phaser.Scene, x: number, y: number, accent = UI_COLORS.crystalCyan) {
    super(scene, x, y);
    this.accent = accent;

    this.box = scene.add
      .rectangle(0, 0, 38, 38, UI_COLORS.panel, 0.9)
      .setStrokeStyle(2, accent, 0.85);
    this.arc = scene.add.graphics();
    this.glyphText = scene.add
      .text(0, -3, 'E', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: UI_COLORS.textHex,
      })
      .setOrigin(0.5);
    this.nameText = scene.add
      .text(0, 26, '', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: UI_COLORS.mutedHex,
      })
      .setOrigin(0.5, 0);

    this.add([this.box, this.arc, this.glyphText, this.nameText]);
    this.setScrollFactor(0).setDepth(DEPTH.hud);
    scene.add.existing(this);
  }

  configure(glyph: string, shortName: string, accent: number, unlocked = true): void {
    this.accent = accent;
    this.setVisible(unlocked);
    this.glyphText.setText(glyph);
    this.nameText.setText(shortName);
    this.box.setStrokeStyle(2, accent, 0.9);
  }

  setCooldownRatio(remainingRatio: number): void {
    this.arc.clear();
    if (remainingRatio <= 0.01) {
      this.box.setAlpha(0.95);
      return;
    }
    this.box.setAlpha(0.55);
    this.arc.lineStyle(3, this.accent, 0.9);
    this.arc.beginPath();
    this.arc.arc(
      0,
      0,
      15,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * (1 - Math.min(1, remainingRatio)),
    );
    this.arc.strokePath();
  }
}

/**
 * HintBubble (`§5.2`, `§11`, `§15`): corner companion bubble for Pip with optional `✦` AI badge.
 */
export class HintBubble extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private header: Phaser.GameObjects.Text;
  private bodyText: Phaser.GameObjects.Text;
  private hideTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, x = GAME.WIDTH - 196, y = GAME.HEIGHT - 68) {
    super(scene, x, y);
    this.bg = scene.add
      .rectangle(0, 0, 356, 84, UI_COLORS.panel, 0.94)
      .setStrokeStyle(2, UI_COLORS.crystalCyan, 0.9);
    const pipIcon = scene.add.image(-154, -14, 'pip').setScale(1.1);
    this.header = scene.add
      .text(-136, -32, 'PIP · HINT  [H dismiss]', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: UI_COLORS.crystalCyanHex,
      })
      .setOrigin(0, 0);
    this.bodyText = scene.add
      .text(-136, -12, '', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: UI_COLORS.textHex,
        wordWrap: { width: 298 },
      })
      .setOrigin(0, 0);

    this.add([this.bg, pipIcon, this.header, this.bodyText]);
    this.setScrollFactor(0).setDepth(DEPTH.hud + 5).setVisible(false);
    scene.add.existing(this);
  }

  showHint(text: string, tier: 1 | 2 | 3, fromAi: boolean): void {
    this.hideTimer?.remove(false);
    const aiMark = fromAi ? ' ✦' : '';
    this.header.setText(`PIP · TIER ${tier} HINT${aiMark}  [H dismiss]`);
    this.bodyText.setText(text);
    this.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 180 });
    this.hideTimer = this.scene.time.delayedCall(6000, () => this.dismiss());
  }

  dismiss(): void {
    this.hideTimer?.remove(false);
    if (!this.visible) return;
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: 200,
      onComplete: () => this.setVisible(false),
    });
  }
}

/**
 * BossHealthBar (`§12.2`): 3-phase Umbra health bar with phase dividers.
 */
export class BossHealthBar extends Phaser.GameObjects.Container {
  private fill: Phaser.GameObjects.Rectangle;
  private titleText: Phaser.GameObjects.Text;
  private readonly barWidth = 420;

  constructor(scene: Phaser.Scene, x = GAME.WIDTH / 2, y = 76) {
    super(scene, x, y);
    const frame = scene.add
      .rectangle(0, 0, this.barWidth + 6, 16, UI_COLORS.bgBase, 0.92)
      .setStrokeStyle(2, UI_COLORS.danger, 0.9);
    this.fill = scene.add
      .rectangle(-this.barWidth / 2, 0, this.barWidth, 10, UI_COLORS.danger, 1)
      .setOrigin(0, 0.5);

    // Phase markers at 33% and 66%
    const m1 = scene.add.rectangle(-this.barWidth / 6, 0, 2, 16, UI_COLORS.gold, 0.85);
    const m2 = scene.add.rectangle(this.barWidth / 6, 0, 2, 16, UI_COLORS.gold, 0.85);

    this.titleText = scene.add
      .text(0, -18, 'UMBRA, THE DARK KING', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0.5);

    this.add([frame, this.fill, m1, m2, this.titleText]);
    this.setScrollFactor(0).setDepth(DEPTH.hud + 2).setVisible(false);
    scene.add.existing(this);
  }

  updateBoss(hp: number, maxHp: number, phase: 1 | 2 | 3, name: string, visible: boolean): void {
    this.setVisible(visible);
    if (!visible) return;
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    this.fill.width = this.barWidth * ratio;
    this.titleText.setText(`${name.toUpperCase()}  ·  PHASE ${phase}/3`);
  }
}
