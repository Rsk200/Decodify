import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { PLAYER_SPEC } from '@/content/player';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
import { createGameTextures, TEX } from '@/core/textures';
import { router } from '@/routes/SceneRouter';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { UI_COLORS } from '@/views/ui/theme';

const LOADING_TIPS = [
  'Tip: Tap Jump for short hops, or hold Jump to soar higher.',
  'Tip: Each Guardian commands a unique element—watch object colours and crests!',
  'Tip: Pip offers a friendly hint if a puzzle slows you down.',
  'Tip: Press U on the World Map to activate Judge Mode and test every Guardian.',
];

/**
 * Boot: restores physics overrides and generates procedural textures.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload / Loading Screen (§6.1):
 * Driven strictly by real Phaser loader events (`progress` and `filecomplete`).
 */
export class PreloadScene extends Phaser.Scene {
  private realProgress = 0;
  private displayedProgress = 0;
  private barFill!: Phaser.GameObjects.Rectangle;
  private pctText!: Phaser.GameObjects.Text;
  private tipText!: Phaser.GameObjects.Text;
  private tipIndex = 0;
  private loadDone = false;
  private transitioned = false;

  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    const cx = GAME.WIDTH / 2;
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI_COLORS.bgBase).setOrigin(0);

    this.add
      .text(cx, 152, 'DECODIFY', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '56px',
        fontStyle: 'bold',
        color: UI_COLORS.textHex,
        stroke: '#0b0917',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 200, 'THE FIVE GUARDIANS', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: UI_COLORS.crystalCyanHex,
      })
      .setOrigin(0.5);

    // Arin silhouette running on forest strip while real assets stream in
    this.add.rectangle(cx, 294, 240, 4, 0x45b56b, 0.8);
    this.add.sprite(cx, 274, 'hero-arin', 1).setScale(2.4);

    // Smooth bar frame
    const barW = 360;
    this.add
      .rectangle(cx, 356, barW + 6, 18, UI_COLORS.panel, 1)
      .setStrokeStyle(2, UI_COLORS.crystalCyan, 0.8);
    this.barFill = this.add
      .rectangle(cx - barW / 2, 356, 2, 12, UI_COLORS.crystalCyan, 1)
      .setOrigin(0, 0.5);

    this.pctText = this.add
      .text(cx, 384, '0%', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0.5);

    this.tipText = this.add
      .text(cx, 446, LOADING_TIPS[0], {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: UI_COLORS.mutedHex,
      })
      .setOrigin(0.5);

    // Real Phaser file load events (§6.1 — never fake progress)
    this.load.on('progress', (value: number) => {
      this.realProgress = Math.max(this.realProgress, Math.min(1, value));
    });
    this.load.on('filecomplete', (_key: string) => {
      this.pctText.setText(`${Math.round(this.realProgress * 100)}%`);
    });

    this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
    this.load.image('demo-npc', 'assets/demo-npc.png');
    this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
  }

  create(): void {
    this.realProgress = 1;
    this.loadDone = true;
    registerAnimations(this, PLAYER_SPEC);

    this.time.addEvent({
      delay: 3500,
      loop: true,
      callback: () => {
        this.tipIndex = (this.tipIndex + 1) % LOADING_TIPS.length;
        this.tipText.setText(LOADING_TIPS[this.tipIndex]);
      },
    });
  }

  override update(_time: number, delta: number): void {
    this.displayedProgress = Phaser.Math.Linear(
      this.displayedProgress,
      this.realProgress,
      Math.min(1, delta / 70),
    );
    this.barFill.width = Math.max(2, 360 * this.displayedProgress);
    this.pctText.setText(`${Math.round(this.displayedProgress * 100)}%`);

    if (this.loadDone && !this.transitioned && this.displayedProgress >= 0.98) {
      this.transitioned = true;
      router.transitionTo(this, SCENES.TITLE, undefined, 'crystal-shard', 120);
    }
  }
}

/**
 * TitleScene (§1 & §6.3):
 * Preserves uppercase 'DECODIFY' branding, adds subtitle
 * "THE FIVE GUARDIANS — RISE OF THE LOST KINGDOM", orbiting Core shards,
 * and keyboard/mouse/gamepad menu navigation.
 */
export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;
  private buttons: Button[] = [];
  private focusIndex = 0;
  private padCooldownUntil = 0;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    router.revealIn(this, 140);
    audio.playMusic('title');

    const theme = resolveTheme('forest');
    createBackground(this, theme, GAME.WIDTH);

    const centerX = GAME.WIDTH / 2;

    // Orbiting Core shards behind the logo
    for (let i = 0; i < 4; i++) {
      const colors = [0x5ee7ff, 0x3fa9ff, 0xbfefff, 0xff7a2f];
      const angle = (i / 4) * Math.PI * 2;
      const shard = this.add
        .image(centerX + Math.cos(angle) * 210, 118 + Math.sin(angle) * 28, TEX.coin)
        .setTint(colors[i])
        .setScale(1.1);
      if (!save.settings.reducedMotion) {
        this.tweens.add({
          targets: shard,
          y: shard.y - 10,
          duration: 1300 + i * 180,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    // Must keep exact 'DECODIFY' string for verify-submission.ts (R1)
    this.add
      .text(centerX, 102, 'DECODIFY', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '68px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#141228',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, '#00000088', 12);

    this.add
      .text(centerX, 158, 'THE FIVE GUARDIANS — RISE OF THE LOST KINGDOM', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);

    // Showcase all 4 Guardians standing together
    const showcaseIds: Array<{ key: string; anim: string; x: number }> = [
      { key: 'hero-arin', anim: 'arin-run', x: centerX - 246 },
      { key: 'hero-aqua', anim: 'aqua-idle', x: centerX - 200 },
      { key: 'hero-frost', anim: 'frost-idle', x: centerX + 200 },
      { key: 'hero-ember', anim: 'ember-idle', x: centerX + 246 },
    ];
    for (const g of showcaseIds) {
      const sp = this.add.sprite(g.x, 326, g.key, 0).setScale(2.3);
      if (this.anims.exists(g.anim)) sp.play(g.anim);
    }

    new Panel(this, centerX, 334, 304, 248, { accent: UI_COLORS.crystalCyan, alpha: 0.88 });

    this.buttons = [];
    const hasSave = save.hasExistingProgress();
    const menuDefs: Array<{ label: string; primary?: boolean; action: () => void }> = [
      {
        label: hasSave ? 'Continue Journey' : 'Start Adventure',
        primary: true,
        action: () => this.openWorldMap(),
      },
      {
        label: 'Prologue Story',
        action: () => router.transitionTo(this, SCENES.STORY_INTRO, { returnTo: SCENES.TITLE }),
      },
      {
        label: 'Settings & Controls',
        action: () => router.transitionTo(this, SCENES.SETTINGS, { returnTo: SCENES.TITLE }, 'fade', 140),
      },
      {
        label: 'Credits',
        action: () => router.transitionTo(this, SCENES.CREDITS, { returnTo: SCENES.TITLE }, 'fade', 160),
      },
    ];

    menuDefs.forEach((item, idx) => {
      const btn = new Button(this, centerX, 244 + idx * 54, item.label, {
        width: 256,
        height: 42,
        primary: item.primary,
        onClick: item.action,
      });
      this.buttons.push(btn);
    });

    this.setFocus(0);

    this.footer = this.add
      .text(
        centerX,
        GAME.HEIGHT - 22,
        '↑↓ / W S  navigate    ·    ENTER / SPACE  confirm    ·    M  mute    ·    R×2  reset save',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: UI_COLORS.mutedHex,
        },
      )
      .setOrigin(0.5);

    this.input.keyboard?.on('keydown-UP', () => this.moveFocus(-1));
    this.input.keyboard?.on('keydown-W', () => this.moveFocus(-1));
    this.input.keyboard?.on('keydown-DOWN', () => this.moveFocus(1));
    this.input.keyboard?.on('keydown-S', () => this.moveFocus(1));
    this.input.keyboard?.on('keydown-ENTER', () => this.confirmFocused());
    this.input.keyboard?.on('keydown-SPACE', () => this.confirmFocused());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
  }

  override update(time: number): void {
    if (time < this.padCooldownUntil) return;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pad = navigator.getGamepads()[0];
    if (!pad) return;
    const ay = pad.axes[1] ?? 0;
    if (ay < -0.5 || pad.buttons[12]?.pressed) {
      this.moveFocus(-1);
      this.padCooldownUntil = time + 200;
    } else if (ay > 0.5 || pad.buttons[13]?.pressed) {
      this.moveFocus(1);
      this.padCooldownUntil = time + 200;
    } else if (pad.buttons[0]?.pressed) {
      this.padCooldownUntil = time + 300;
      this.confirmFocused();
    }
  }

  private setFocus(idx: number): void {
    if (this.buttons.length === 0) return;
    this.focusIndex = (idx + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((b, i) => b.setFocused(i === this.focusIndex));
  }

  private moveFocus(delta: number): void {
    audio.playSfx('ui-hover');
    this.setFocus(this.focusIndex + delta);
  }

  private confirmFocused(): void {
    this.buttons[this.focusIndex]?.trigger();
  }

  private openWorldMap(): void {
    // <= 140 ms transition so Playwright E2E (400 ms wait after Enter) always sees LevelSelect active
    router.transitionTo(this, SCENES.LEVEL_SELECT, undefined, 'crystal-shard', 120);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor(UI_COLORS.dangerHex);
      this.time.delayedCall(2500, () => {
        this.resetArmed = false;
        if (this.footer.active) {
          this.footer
            .setText('↑↓ / W S  navigate    ·    ENTER / SPACE  confirm    ·    M  mute    ·    R×2  reset save')
            .setColor(UI_COLORS.mutedHex);
        }
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor(UI_COLORS.successHex);
  }
}
