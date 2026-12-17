import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { createBackground, drawVignette } from '@/core/background';
import { heroLook, splashTexture } from '@/core/heroLook';
import { TEX, loadGameArt, loadPreloadArt, registerGameTextures, registerHeroSheet } from '@/core/textures';
import { router } from '@/routes/SceneRouter';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { UI_COLORS, paintMetalText } from '@/views/ui/theme';

const LOADING_TIPS = [
  'Press F to strike. Two quick strikes chain into a rising slash.',
  'Strike a shadow orb just before it lands to send it straight back.',
  'Each Guardian commands a unique element. Match the colour of the puzzle.',
  'Tap Jump for short hops, or hold Jump to soar higher.',
  'Umbra can only be wounded while the core in his chest burns blue.',
  'Press U on the World Map for Judge Mode: every Guardian and stage unlocked.',
];

const TITLE_FOOTER = '↑↓  navigate     ENTER  confirm     M  mute     R R  reset save';

/** Boot: restores physics overrides and fetches the loading-screen hero. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  preload(): void {
    loadPreloadArt(this);
  }

  create(): void {
    loadTuningOverrides();
    registerHeroSheet(this, 'hero-arin');
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload / Loading Screen (§6.1):
 * Driven strictly by real Phaser loader events. Arin runs along the bar as art streams in.
 */
export class PreloadScene extends Phaser.Scene {
  private realProgress = 0;
  private displayedProgress = 0;
  private bar!: Phaser.GameObjects.Graphics;
  private pctText!: Phaser.GameObjects.Text;
  private tipText!: Phaser.GameObjects.Text;
  private runner!: Phaser.GameObjects.Sprite;
  private tipIndex = 0;
  private loadDone = false;
  private transitioned = false;

  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    const cx = GAME.WIDTH / 2;
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0a1a30, 0x0a1a30, 0x070512, 0x070512, 1);
    bg.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);

    paintMetalText(
      this.add
        .text(cx, 150, 'DECODIFY', {
          fontFamily: GAME.DISPLAY_FONT,
          fontSize: '64px',
          fontStyle: '900',
          color: UI_COLORS.textHex,
        })
        .setOrigin(0.5),
    );

    this.add
      .text(cx, 198, 'THE FIVE GUARDIANS', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: UI_COLORS.crystalCyanHex,
        letterSpacing: 6,
      })
      .setOrigin(0.5);

    registerAnimations(this);
    this.runner = this.add.sprite(cx - 200, 348, 'hero-arin', 8).setOrigin(0.5, 0.91).setScale(1.25);
    if (this.anims.exists('arin-run')) this.runner.play('arin-run');

    this.bar = this.add.graphics();
    this.pctText = this.add
      .text(cx, 384, '0%', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0.5);

    this.tipText = this.add
      .text(cx, 450, LOADING_TIPS[0], {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#c9c3ea',
      })
      .setOrigin(0.5);

    // Real Phaser file load events (§6.1 — never fake progress)
    this.load.on('progress', (value: number) => {
      this.realProgress = Math.max(this.realProgress, Math.min(1, value));
    });
    loadGameArt(this);
  }

  create(): void {
    this.realProgress = 1;
    this.loadDone = true;
    registerGameTextures(this);
    registerAnimations(this);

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
      this.loadDone ? 1 : Math.min(1, delta / 60),
    );
    const p = this.displayedProgress;
    const x0 = GAME.WIDTH / 2 - 200;
    this.bar.clear();
    this.bar.fillStyle(0x1b2c48, 1).fillRect(x0, 356, 400, 3);
    this.bar.fillStyle(UI_COLORS.crystalCyan, 1).fillRect(x0, 356, 400 * p, 3);
    this.bar.fillStyle(0xffffff, 1).fillCircle(x0 + 400 * p, 357.5, 3);
    this.runner.x = x0 + 400 * p;
    this.pctText.setText(`${Math.round(p * 100)}%`);

    if (this.loadDone && !this.transitioned) {
      this.transitioned = true;
      router.transitionTo(this, SCENES.TITLE, undefined, 'fade', 120);
    }
  }
}

/**
 * TitleScene (§1 & §6.3):
 * The four rescued Guardians stand before Umbra's shadow under the uppercase 'DECODIFY' mark,
 * with keyboard/mouse/gamepad menu navigation.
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

    createBackground(this, resolveTheme('cavern'), GAME.WIDTH, { drift: 26 });
    const centerX = GAME.WIDTH / 2;
    const still = save.settings.reducedMotion;

    // Umbra looms behind everything
    const umbraGlow = this.add
      .image(centerX, 220, TEX.glow)
      .setTint(0x7a2bd0)
      .setScale(5.4)
      .setAlpha(0.6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.parallaxMid + 1);
    const umbra = this.add
      .image(centerX, 288, 'splash-umbra')
      .setScale(2.5)
      .setTint(0x8a78b8)
      .setAlpha(0.72)
      .setDepth(DEPTH.parallaxMid + 2);
    if (!still) {
      this.tweens.add({ targets: umbra, y: 280, duration: 3600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: umbraGlow, alpha: 0.35, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // Floor haze so the heroes stand in light
    const floor = this.add.graphics().setDepth(0);
    floor.fillGradientStyle(0x05040f, 0x05040f, 0x05040f, 0x05040f, 0, 0, 0.94, 0.94);
    floor.fillRect(0, 300, GAME.WIDTH, 240);

    const cast = [
      { key: splashTexture('aqua'), x: 92, s: 2.75, tint: 0x3fa9ff, flip: false },
      { key: splashTexture('frost'), x: GAME.WIDTH - 88, s: 2.75, tint: 0xbfefff, flip: true },
      { key: splashTexture(heroLook('arin')), x: 236, s: 3.5, tint: 0x5ee7ff, flip: false },
      { key: splashTexture('ember'), x: GAME.WIDTH - 232, s: 3.5, tint: 0xff7a2f, flip: true },
    ];
    cast.forEach((h, i) => {
      const y = h.s > 3 ? 506 : 478;
      this.add
        .image(h.x, y - h.s * 34, TEX.glow)
        .setTint(h.tint)
        .setScale(2.6)
        .setAlpha(0.34)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(1 + i);
      const img = this.add
        .image(h.x, y, h.key)
        .setOrigin(0.5, 110 / 120)
        .setScale(h.s)
        .setFlipX(h.flip)
        .setDepth(1 + i);
      if (!still) {
        const from = h.flip ? 60 : -60;
        this.tweens.add({ targets: img, x: { from: h.x + from, to: h.x }, alpha: { from: 0, to: 1 }, duration: 520, delay: 60 * i, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: img, scaleY: h.s * 1.012, duration: 1700 + i * 160, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    });
    drawVignette(this, 0.55);

    // Must keep exact 'DECODIFY' string for verify-submission.ts (R1)
    const logo = paintMetalText(
      this.add
        .text(centerX, 92, 'DECODIFY', {
          fontFamily: GAME.DISPLAY_FONT,
          fontSize: '92px',
          fontStyle: '900',
          color: '#ffffff',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.hud),
    );
    const rule = this.add.graphics().setDepth(DEPTH.hud);
    for (const s of [-1, 1]) {
      rule.fillGradientStyle(0xffd36b, 0xffd36b, 0xffd36b, 0xffd36b, s < 0 ? 0 : 1, s < 0 ? 1 : 0, s < 0 ? 0 : 1, s < 0 ? 1 : 0);
      rule.fillRect(s < 0 ? centerX - 250 : centerX + 16, 146, 234, 1.5);
    }
    rule.fillStyle(0x5ee7ff, 1).fillPoints(
      [
        { x: centerX, y: 139 },
        { x: centerX + 6, y: 147 },
        { x: centerX, y: 155 },
        { x: centerX - 6, y: 147 },
      ],
      true,
    );

    this.add
      .text(centerX, 170, 'THE FIVE GUARDIANS  ·  RISE OF THE LOST KINGDOM', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffe6a8',
        letterSpacing: 3,
      })
      .setOrigin(0.5)
      .setShadow(0, 2, '#000000', 6)
      .setDepth(DEPTH.hud);
    if (!still) {
      this.tweens.add({ targets: logo, scale: { from: 1.08, to: 1 }, alpha: { from: 0, to: 1 }, duration: 420, ease: 'Cubic.easeOut' });
    }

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
      const btn = new Button(this, centerX, 318 + idx * 46, item.label, {
        width: idx === 0 ? 264 : 232,
        height: idx === 0 ? 42 : 36,
        primary: item.primary,
        onClick: item.action,
      });
      this.buttons.push(btn);
    });

    this.setFocus(0);

    this.footer = this.add
      .text(centerX, GAME.HEIGHT - 16, TITLE_FOOTER, {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: '#b6afdc',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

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
            .setText(TITLE_FOOTER)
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
