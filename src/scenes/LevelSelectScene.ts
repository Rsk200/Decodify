import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { aiController } from '@/controllers/AiController';
import { TEX } from '@/core/textures';
import { WORLDS } from '@/levels/worlds';
import { CHARACTERS, CHARACTER_ORDER } from '@/models/characters';
import { WORLD_MAP_CH2_WHISPER } from '@/models/dialogue';
import { router } from '@/routes/SceneRouter';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { CharacterId, LevelDef } from '@/types';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { UI_COLORS } from '@/views/ui/theme';

interface MapNode {
  kind: 'level' | 'chapter2';
  level?: LevelDef;
  x: number;
  y: number;
  unlocked: boolean;
  completed: boolean;
  circle: Phaser.GameObjects.Arc;
  ring: Phaser.GameObjects.Arc;
}

const NODE_POSITIONS: Array<{ x: number; y: number }> = [
  { x: 112, y: 274 },
  { x: 256, y: 204 },
  { x: 412, y: 282 },
  { x: 568, y: 196 },
  { x: 724, y: 266 },
  { x: 862, y: 214 }, // Chapter Two Sealed Fog Node
];

/**
 * World Map Scene (`SCENES.LEVEL_SELECT` — §6.4):
 * Hand-composed realm map (Forest -> Caverns -> Aqueduct -> Citadel -> Inferno -> Chapter Two Fog),
 * walking Arin avatar, level stats info card, Guardian selector, Chapter Two teaser whisper,
 * and the non-negotiable `U` Judge Shortcut.
 */
export class LevelSelectScene extends Phaser.Scene {
  private nodes: MapNode[] = [];
  private selected = 0;
  private avatar!: Phaser.GameObjects.Sprite;
  private infoTitle!: Phaser.GameObjects.Text;
  private infoMeta!: Phaser.GameObjects.Text;
  private infoBanter!: Phaser.GameObjects.Text;
  private infoPortrait!: Phaser.GameObjects.Image;
  private toastText!: Phaser.GameObjects.Text;
  private whisperIndex = 0;
  private chosenCharacter: CharacterId | null = null;
  private padCooldownUntil = 0;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(data?: { toast?: string }): void {
    this.nodes = [];
    this.chosenCharacter = null;
    router.revealIn(this, 120);
    audio.playMusic('title');

    // Deep kingdom parchment/night map backdrop
    const reduced = save.settings.reducedMotion;
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x0d0b22, 0x0d0b22, 0x1e1840, 0x1e1840, 1);
    sky.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
    for (let i = 0; i < 90; i++) {
      sky.fillStyle(0xffffff, 0.12 + Math.random() * 0.4);
      sky.fillCircle(Math.random() * GAME.WIDTH, Math.random() * GAME.HEIGHT, Math.random() > 0.9 ? 1.5 : 0.8);
    }
    if (!reduced) {
      for (let i = 0; i < 10; i++) {
        const tw = this.add
          .image(Math.random() * GAME.WIDTH, Math.random() * GAME.HEIGHT, TEX.particle)
          .setTint(i % 3 === 0 ? UI_COLORS.gold : UI_COLORS.crystalCyan)
          .setScale(0.3)
          .setAlpha(0.15);
        this.tweens.add({
          targets: tw,
          alpha: 0.9,
          scale: 0.55,
          duration: 800 + Math.random() * 1500,
          delay: Math.random() * 1800,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    const mapBg = this.add.graphics();
    mapBg.fillStyle(0x000000, 0.35);
    mapBg.fillRoundedRect(32, 80, GAME.WIDTH - 56, 276, 18);
    mapBg.fillStyle(0x1b1736, 0.96);
    mapBg.fillRoundedRect(28, 72, GAME.WIDTH - 56, 276, 18);
    mapBg.fillStyle(0x251f4a, 0.6);
    mapBg.fillRoundedRect(28, 72, GAME.WIDTH - 56, 120, { tl: 18, tr: 18, bl: 0, br: 0 });
    mapBg.lineStyle(6, UI_COLORS.crystalCyan, 0.08);
    mapBg.strokeRoundedRect(26, 70, GAME.WIDTH - 52, 280, 20);
    mapBg.lineStyle(2, UI_COLORS.panelBorder, 0.9);
    mapBg.strokeRoundedRect(28, 72, GAME.WIDTH - 56, 276, 18);

    // Biome terrain tint regions across the map
    const regionColors = [0x1f4738, 0x261f4d, 0x173b5c, 0x263f61, 0x451820];
    regionColors.forEach((col, i) => {
      this.add.circle(115 + i * 152, 232, 96, col, 0.18);
      this.add.circle(115 + i * 152, 232, 70, col, 0.3);
    });
    this.drawRegionIcons();

    // Chapter Two fog bank & silhouetted spires on far right (§6.4)
    const fog = this.add.graphics();
    fog.fillStyle(0x2a2447, 0.82);
    fog.fillRoundedRect(796, 82, 130, 256, 12);
    fog.fillStyle(0x120f24, 0.9);
    fog.fillTriangle(828, 255, 846, 132, 864, 255);
    fog.fillTriangle(860, 255, 882, 114, 904, 255);

    this.add
      .text(GAME.WIDTH / 2, 34, 'KINGDOM OF THE CRYSTAL CORE', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: UI_COLORS.textHex,
        stroke: '#0b0917',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const allRegisteredLevels = WORLDS.flatMap((w) => w.levels);

    // Glowing connecting path lines
    const pathGfx = this.add.graphics();
    for (let i = 0; i < allRegisteredLevels.length; i++) {
      const a = NODE_POSITIONS[Math.min(i, NODE_POSITIONS.length - 1)];
      const b = NODE_POSITIONS[Math.min(i + 1, NODE_POSITIONS.length - 1)];
      const nextLevelObj = allRegisteredLevels[i + 1];
      const lit = nextLevelObj ? save.isUnlocked(nextLevelObj.id) : false;
      if (lit) {
        pathGfx.lineStyle(10, UI_COLORS.crystalCyan, 0.12);
        pathGfx.lineBetween(a.x, a.y, b.x, b.y);
      }
      pathGfx.lineStyle(lit ? 4 : 2, lit ? UI_COLORS.crystalCyan : 0x473f73, lit ? 0.88 : 0.45);
      pathGfx.lineBetween(a.x, a.y, b.x, b.y);

      // Travelling sparkle along unlocked paths
      if (lit && !reduced && (a.x !== b.x || a.y !== b.y)) {
        const spark = this.add.image(a.x, a.y, TEX.particle).setTint(0xffffff).setScale(0.5);
        this.tweens.add({
          targets: spark,
          x: b.x,
          y: b.y,
          duration: 1400,
          delay: i * 260,
          repeat: -1,
          repeatDelay: 600,
          ease: 'Sine.easeInOut',
          onRepeat: () => spark.setPosition(a.x, a.y),
        });
      }
    }

    // Build level nodes
    allRegisteredLevels.forEach((level, idx) => {
      const pos = NODE_POSITIONS[idx] ?? {
        x: 90 + idx * 130,
        y: 230 + (idx % 2 === 0 ? 30 : -30),
      };
      const unlocked = save.isUnlocked(level.id);
      const completed = save.isCompleted(level.id) || Boolean(save.bestFor(level.id));
      const guardId = level.character ?? 'arin';
      const accent = CHARACTERS[guardId].accent;

      if (unlocked) {
        const halo = this.add.circle(pos.x, pos.y, 34, accent, 0.16);
        if (!reduced) {
          this.tweens.add({
            targets: halo,
            scale: 1.25,
            alpha: 0.05,
            duration: 1300 + idx * 90,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      }
      const ring = this.add
        .circle(pos.x, pos.y, 28, 0x000000, 0)
        .setStrokeStyle(3, UI_COLORS.gold, 0);
      if (!reduced) {
        this.tweens.add({
          targets: ring,
          scale: 1.14,
          duration: 620,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
      const circle = this.add
        .circle(pos.x, pos.y, 22, unlocked ? 0x26214a : 0x16132b, 1)
        .setStrokeStyle(2.5, unlocked ? accent : 0x4b4470, 0.95)
        .setInteractive({ useHandCursor: true });

      this.add
        .text(pos.x, pos.y, unlocked ? level.id : '🔒', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: unlocked ? UI_COLORS.textHex : UI_COLORS.mutedHex,
        })
        .setOrigin(0.5);

      if (completed) {
        this.add
          .text(pos.x, pos.y - 33, '♛', {
            fontFamily: GAME.FONT,
            fontSize: '15px',
            color: UI_COLORS.goldHex,
          })
          .setOrigin(0.5);
      }

      this.add
        .text(pos.x, pos.y + 34, level.name, {
          fontFamily: GAME.FONT,
          fontSize: '12px',
          color: unlocked ? UI_COLORS.textHex : UI_COLORS.mutedHex,
          align: 'center',
          wordWrap: { width: 124 },
        })
        .setOrigin(0.5, 0);

      const nodeIndex = this.nodes.length;
      circle.on('pointerover', () => this.select(nodeIndex));
      circle.on('pointerdown', () => {
        this.select(nodeIndex);
        this.activateSelected();
      });

      this.nodes.push({
        kind: 'level',
        level,
        x: pos.x,
        y: pos.y,
        unlocked,
        completed,
        circle,
        ring,
      });
    });

    // Build Chapter Two sealed fog rune node (§6.4)
    const ch2Pos = NODE_POSITIONS[5];
    const ch2Ring = this.add
      .circle(ch2Pos.x, ch2Pos.y, 28, 0x000000, 0)
      .setStrokeStyle(3, UI_COLORS.gold, 0);
    const ch2Circle = this.add
      .circle(ch2Pos.x, ch2Pos.y, 22, 0x1d1736, 0.95)
      .setStrokeStyle(2, 0x9b94c9, 0.7)
      .setInteractive({ useHandCursor: true });

    const rune = this.add
      .text(ch2Pos.x, ch2Pos.y, '❖', {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        color: '#b8a9ff',
      })
      .setOrigin(0.5);

    if (!save.settings.reducedMotion) {
      this.tweens.add({
        targets: rune,
        alpha: 0.35,
        duration: 1100,
        yoyo: true,
        repeat: -1,
      });
    }

    this.add
      .text(ch2Pos.x, ch2Pos.y + 34, 'CHAPTER TWO\nCOMING SOON', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: UI_COLORS.mutedHex,
        align: 'center',
      })
      .setOrigin(0.5, 0);

    const ch2Index = this.nodes.length;
    ch2Circle.on('pointerover', () => this.select(ch2Index));
    ch2Circle.on('pointerdown', () => {
      this.select(ch2Index);
      this.activateSelected();
    });

    this.nodes.push({
      kind: 'chapter2',
      x: ch2Pos.x,
      y: ch2Pos.y,
      unlocked: false,
      completed: false,
      circle: ch2Circle,
      ring: ch2Ring,
    });

    // Walking mini-avatar on the map
    const firstPos = this.nodes[0] ?? { x: 112, y: 274 };
    this.avatar = this.add.sprite(firstPos.x, firstPos.y - 24, 'hero-arin', 0).setScale(1.35);
    if (this.anims.exists('arin-run')) this.avatar.play('arin-run');

    // Bottom Info Card Panel
    new Panel(this, GAME.WIDTH / 2, 424, GAME.WIDTH - 56, 132, {
      accent: UI_COLORS.crystalCyan,
    });

    this.infoPortrait = this.add.image(82, 424, 'portrait-arin').setScale(1.55);
    this.infoTitle = this.add
      .text(132, 376, '', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: UI_COLORS.textHex,
      })
      .setOrigin(0, 0);

    this.infoMeta = this.add
      .text(132, 405, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: UI_COLORS.crystalCyanHex,
        wordWrap: { width: 585 },
      })
      .setOrigin(0, 0);

    this.infoBanter = this.add
      .text(132, 434, '', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: UI_COLORS.mutedHex,
        wordWrap: { width: 570 },
      })
      .setOrigin(0, 0);

    new Button(this, GAME.WIDTH - 128, 404, 'Enter Stage', {
      width: 172,
      height: 38,
      primary: true,
      onClick: () => this.activateSelected(),
    });

    new Button(this, GAME.WIDTH - 128, 450, 'Settings', {
      width: 172,
      height: 32,
      onClick: () =>
        router.transitionTo(this, SCENES.SETTINGS, { returnTo: SCENES.LEVEL_SELECT }, 'fade', 130),
    });

    this.toastText = this.add
      .text(GAME.WIDTH / 2, 92, '', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
        backgroundColor: '#141228ee',
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 16,
        '← → select  ·  ENTER play  ·  TAB Guardian  ·  1-5 quick play  ·  U judge ON  ·  CTRL+U judge OFF  ·  ESC title',
        { fontFamily: GAME.MONO, fontSize: '11px', color: UI_COLORS.mutedHex },
      )
      .setOrigin(0.5);

    this.buildJudgeBadge();
    this.select(0, true);

    if (data?.toast) {
      this.flashToast(data.toast);
    }

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-A', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-D', () => this.move(1));
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.cycleGuardian();
    });
    this.input.keyboard?.on('keydown-C', () => this.cycleGuardian());
    this.input.keyboard?.on('keydown-ENTER', () => this.activateSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.activateSelected());
    this.input.keyboard?.on('keydown-U', (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.disableJudgeMode();
      } else {
        this.triggerJudgeUnlock();
      }
    });
    this.input.keyboard?.on('keydown-ESC', () =>
      router.transitionTo(this, SCENES.TITLE, undefined, 'fade', 140),
    );
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.nodes.length && this.nodes[index]?.kind === 'level') {
        this.select(index);
        this.activateSelected();
      }
    });
  }

  override update(time: number): void {
    if (time < this.padCooldownUntil) return;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pad = navigator.getGamepads()[0];
    if (!pad) return;
    const ax = pad.axes[0] ?? 0;
    if (ax < -0.5 || pad.buttons[14]?.pressed) {
      this.move(-1);
      this.padCooldownUntil = time + 200;
    } else if (ax > 0.5 || pad.buttons[15]?.pressed) {
      this.move(1);
      this.padCooldownUntil = time + 200;
    } else if (pad.buttons[0]?.pressed) {
      this.padCooldownUntil = time + 300;
      this.activateSelected();
    } else if (pad.buttons[1]?.pressed) {
      this.padCooldownUntil = time + 300;
      router.transitionTo(this, SCENES.TITLE, undefined, 'fade', 140);
    }
  }

  /** Little scenery silhouettes for each biome region of the map. */
  private drawRegionIcons(): void {
    const g = this.add.graphics();
    const base = 330;
    // Forest: pines
    g.fillStyle(0x3fa860, 0.55);
    [48, 70, 160].forEach((x, k) => {
      const h = 26 + (k % 2) * 10;
      g.fillTriangle(x - 10, base, x, base - h, x + 10, base);
      g.fillTriangle(x - 8, base - h * 0.45, x, base - h - 8, x + 8, base - h * 0.45);
    });
    // Caverns: crystals
    g.fillStyle(0x9a6cff, 0.6);
    [[196, 22], [206, 32], [216, 18], [312, 26], [322, 16]].forEach(([x, h]) =>
      g.fillTriangle(x - 4, base, x, base - h, x + 4, base),
    );
    // Aqueduct: arches
    g.lineStyle(5, 0x3fa9ff, 0.5);
    [350, 390, 470].forEach((x) => {
      g.beginPath();
      g.arc(x, base - 8, 14, Math.PI, 0, false);
      g.strokePath();
      g.fillStyle(0x3fa9ff, 0.5);
      g.fillRect(x - 16, base - 10, 4, 10);
      g.fillRect(x + 12, base - 10, 4, 10);
    });
    // Citadel: ice spires
    g.fillStyle(0xbfefff, 0.5);
    [500, 518, 536, 636].forEach((x, k) => {
      const h = 24 + (k % 2) * 14;
      g.fillRect(x - 5, base - h, 10, h);
      g.fillTriangle(x - 7, base - h, x, base - h - 14, x + 7, base - h);
    });
    // Inferno: volcano
    g.fillStyle(0xff7a2f, 0.45);
    g.fillTriangle(650, base, 690, base - 40, 730, base);
    g.fillTriangle(744, base, 770, base - 26, 796, base);
    g.fillStyle(0xffd36b, 0.8);
    g.fillRect(684, base - 41, 12, 3);
  }

  private triggerJudgeUnlock(): void {
    if (save.judgeModeActive) {
      this.flashToast('Judge Mode is already ON · press CTRL+U (or click the badge) to turn it off');
      return;
    }
    const allIds = WORLDS.flatMap((w) => w.levels.map((l) => l.id));
    save.enableJudgeMode(allIds);
    audio.playSfx('unlock-fanfare');
    this.scene.restart({ toast: 'Judge mode ON: all levels and Guardians unlocked · CTRL+U to turn off' });
  }

  private disableJudgeMode(): void {
    if (!save.disableJudgeMode()) {
      this.flashToast('Judge Mode is already OFF · press U to turn it on');
      return;
    }
    audio.playSfx('ui-back');
    this.scene.restart({ toast: 'Judge mode OFF: your own progress is restored' });
  }

  private buildJudgeBadge(): void {
    const on = save.judgeModeActive;
    const x = GAME.WIDTH - 104;
    const y = 34;
    const w = 152;
    const h = 30;
    const accent = on ? UI_COLORS.gold : UI_COLORS.panelBorder;

    const glow = this.add.graphics();
    if (on) {
      glow.fillStyle(UI_COLORS.gold, 0.18);
      glow.fillRoundedRect(x - w / 2 - 5, y - h / 2 - 5, w + 10, h + 10, 18);
      if (!save.settings.reducedMotion) {
        this.tweens.add({ targets: glow, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
      }
    }
    const pill = this.add.graphics();
    const draw = (hover: boolean) => {
      pill.clear();
      pill.fillStyle(on ? 0x4a3a12 : UI_COLORS.panel, hover ? 1 : 0.92);
      pill.fillRoundedRect(x - w / 2, y - h / 2, w, h, 15);
      pill.lineStyle(2, hover ? UI_COLORS.gold : accent, 1);
      pill.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 15);
    };
    draw(false);

    this.add
      .circle(x - w / 2 + 16, y, 5, on ? UI_COLORS.success : 0x5a5480)
      .setStrokeStyle(1, 0x000000, 0.4);
    this.add
      .text(x + 6, y, on ? 'JUDGE MODE · ON' : 'JUDGE MODE · OFF', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: on ? UI_COLORS.goldHex : UI_COLORS.mutedHex,
      })
      .setOrigin(0.5);

    this.add
      .zone(x, y, w, h)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => draw(true))
      .on('pointerout', () => draw(false))
      .on('pointerdown', () => (on ? this.disableJudgeMode() : this.triggerJudgeUnlock()));
  }

  private cycleGuardian(): void {
    const unlockedChars = CHARACTER_ORDER.filter((id) => save.isCharacterUnlocked(id));
    if (unlockedChars.length <= 1) {
      this.flashToast('Rescue more Guardians to switch heroes! (Or press U for Judge Mode)');
      return;
    }
    const current = this.effectiveGuardian();
    const nextIdx = (unlockedChars.indexOf(current) + 1) % unlockedChars.length;
    this.chosenCharacter = unlockedChars[nextIdx];
    audio.playSfx('ui-confirm');
    this.refreshInfoCard();
  }

  private effectiveGuardian(): CharacterId {
    if (this.chosenCharacter && save.isCharacterUnlocked(this.chosenCharacter)) {
      return this.chosenCharacter;
    }
    const node = this.nodes[this.selected];
    const rec = node?.level?.character ?? 'arin';
    return save.isCharacterUnlocked(rec) ? rec : 'arin';
  }

  private select(index: number, instant = false): void {
    if (this.nodes.length === 0) return;
    this.selected = (index + this.nodes.length) % this.nodes.length;
    if (!instant) audio.playSfx('ui-hover');

    this.nodes.forEach((node, idx) => {
      const active = idx === this.selected;
      node.ring.setStrokeStyle(3, UI_COLORS.gold, active ? 1 : 0);
    });

    const target = this.nodes[this.selected];
    if (target) {
      this.tweens.killTweensOf(this.avatar);
      if (instant || save.settings.reducedMotion) {
        this.avatar.setPosition(target.x, target.y - 26);
      } else {
        this.tweens.add({
          targets: this.avatar,
          x: target.x,
          y: target.y - 26,
          duration: 210,
          ease: 'Sine.easeOut',
        });
      }
    }

    this.refreshInfoCard();
  }

  private refreshInfoCard(): void {
    const node = this.nodes[this.selected];
    if (!node) return;

    if (node.kind === 'chapter2') {
      this.infoPortrait.setTexture('portrait-umbra');
      this.infoTitle.setText('CHAPTER TWO — THE SIXTH HORIZON (COMING SOON)');
      this.infoMeta.setText('Status: SEALED BEYOND THE FOG   ·   Complete Chapter One for the teaser');
      this.infoBanter.setText(WORLD_MAP_CH2_WHISPER[this.whisperIndex % WORLD_MAP_CH2_WHISPER.length]);
      return;
    }

    const level = node.level!;
    const guardId = this.effectiveGuardian();
    const guard = CHARACTERS[guardId];
    this.infoPortrait.setTexture(guard.portraitKey);
    this.avatar.setTexture(guard.textureKey, 0);
    if (this.anims.exists(`${guardId}-run`)) this.avatar.play(`${guardId}-run`);

    const st = save.statsFor(level.id);
    const best = save.bestFor(level.id);
    const crystalsStr = st
      ? `Crystals ${st.crystals}/${Math.max(st.crystals, st.totalCrystals || st.crystals)}`
      : best
        ? `Crystals ${best.coins}`
        : 'Unexplored';
    const secretStr = st?.secretFound ? 'Secret ◆ Found' : 'Secret ◇ Hidden';
    const timeStr = st?.bestTimeMs != null ? `${(st.bestTimeMs / 1000).toFixed(1)}s` : '--';
    const lockTag = node.unlocked ? (node.completed ? '♛ CLEARED' : 'UNLOCKED') : '🔒 LOCKED';

    this.infoTitle.setText(`${level.id} · ${level.name}   [${lockTag}]`);
    this.infoMeta.setText(
      `Guardian: ${guard.name} · ${crystalsStr} · ${secretStr} · Best: ${timeStr}`,
    );

    const fallbackBanter =
      level.hint ?? `${guard.name} stands ready to reclaim ${level.name}.`;
    this.infoBanter.setText(fallbackBanter);

    if (node.unlocked) {
      aiController.requestUpgrade(
        `map:${level.id}:${guardId}`,
        `Write one upbeat banter line (max 85 chars) spoken by ${guard.name} (${guard.title}) before entering "${level.name}".`,
        fallbackBanter,
        (aiLine) => {
          if (this.scene.isActive() && this.nodes[this.selected]?.level?.id === level.id) {
            this.infoBanter.setText(`✦ ${aiLine}`);
          }
        },
        2000,
      );
    }
  }

  private move(delta: number): void {
    this.chosenCharacter = null;
    this.select(this.selected + delta);
  }

  private activateSelected(): void {
    const node = this.nodes[this.selected];
    if (!node) return;

    if (node.kind === 'chapter2') {
      audio.playSfx('fizzle');
      this.whisperIndex += 1;
      this.infoBanter.setText(WORLD_MAP_CH2_WHISPER[this.whisperIndex % WORLD_MAP_CH2_WHISPER.length]);
      this.flashToast('Sealed… for now.');
      return;
    }

    if (!node.unlocked || !node.level) {
      audio.playSfx('fizzle');
      if (save.settings.screenShake !== 'off') {
        this.cameras.main.shake(110, 0.004);
      }
      this.flashToast('Beat the previous stage (or press U for Judge Mode) to unlock!');
      return;
    }

    const hero = this.effectiveGuardian();
    gameState.startRun(node.level.id, hero);
    // <= 100 ms transition so Playwright E2E (700 ms wait) reliably detects Game + Hud active
    router.transitionTo(
      this,
      SCENES.GAME,
      { levelId: node.level.id, characterId: hero },
      'crystal-shard',
      90,
    );
  }

  private flashToast(msg: string): void {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(msg).setAlpha(1);
    this.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: 2600,
      duration: 380,
    });
  }
}
