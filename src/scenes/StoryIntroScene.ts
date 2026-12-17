import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { aiController } from '@/controllers/AiController';
import { TEX } from '@/core/textures';
import { PROLOGUE_PANELS, type StoryPanel } from '@/models/dialogue';
import { router } from '@/routes/SceneRouter';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { addBackdrop, addHero, addLight } from '@/views/ui/cinema';
import { UI_COLORS } from '@/views/ui/theme';

/**
 * Story Intro Scene (§6.2):
 * Narrator Elder Lumen presents 5 full-screen painted tableaux with slow camera drift,
 * typewriter text, optional AI flavour line on the closing panel, and
 * 0.6 s radial hold-Esc-to-skip (plus corner Skip button).
 */
export class StoryIntroScene extends Phaser.Scene {
  private panelIndex = 0;
  private charIndex = 0;
  private fullText = '';
  private typingTimer?: Phaser.Time.TimerEvent;
  private artContainer!: Phaser.GameObjects.Container;
  private titleText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private aiTag!: Phaser.GameObjects.Text;
  private skipRing!: Phaser.GameObjects.Graphics;
  private escHeld = false;
  private escHoldMs = 0;
  private returnTo: string = SCENES.LEVEL_SELECT;

  constructor() {
    super(SCENES.STORY_INTRO);
  }

  create(data?: { returnTo?: string }): void {
    this.returnTo = data?.returnTo ?? SCENES.LEVEL_SELECT;
    this.panelIndex = 0;
    this.escHeld = false;
    this.escHoldMs = 0;

    router.revealIn(this, 160);
    audio.playMusic('title');

    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05040c).setOrigin(0);
    this.artContainer = this.add.container(0, 0);

    // Ink the lower third for the narration
    const ink = this.add.graphics();
    ink.fillGradientStyle(0x05040c, 0x05040c, 0x05040c, 0x05040c, 0, 0, 0.96, 0.96);
    ink.fillRect(0, 300, GAME.WIDTH, 130);
    ink.fillStyle(0x05040c, 0.96).fillRect(0, 430, GAME.WIDTH, 110);

    new Panel(this, GAME.WIDTH / 2, 448, 800, 132, { accent: UI_COLORS.gold });
    this.add.image(GAME.WIDTH / 2 - 334, 448, 'portrait-lumen').setScale(2.5);

    this.titleText = this.add
      .text(GAME.WIDTH / 2 - 272, 396, '', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0, 0);

    this.aiTag = this.add
      .text(GAME.WIDTH / 2 + 372, 396, '✦ AI', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: UI_COLORS.crystalCyanHex,
      })
      .setOrigin(1, 0)
      .setVisible(false);

    this.bodyText = this.add
      .text(GAME.WIDTH / 2 - 272, 424, '', {
        fontFamily: GAME.FONT,
        fontSize: '21px',
        color: UI_COLORS.textHex,
        wordWrap: { width: 630 },
        lineSpacing: 2,
      })
      .setOrigin(0, 0);

    this.add
      .text(GAME.WIDTH / 2 + 372, 526, 'SPACE next     hold ESC to skip', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#b6afdc',
      })
      .setOrigin(1, 0.5);

    new Button(this, GAME.WIDTH - 86, 34, 'Skip »', {
      width: 112,
      height: 32,
      onClick: () => this.finishStory(),
    });

    this.skipRing = this.add.graphics().setDepth(300);

    const advance = () => this.onAdvance();
    this.input.keyboard?.on('keydown-SPACE', advance);
    this.input.keyboard?.on('keydown-ENTER', advance);
    this.input.on('pointerdown', (_ptr: Phaser.Input.Pointer, objs: Phaser.GameObjects.GameObject[]) => {
      if (objs.length === 0) advance();
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      this.escHeld = true;
    });
    this.input.keyboard?.on('keyup-ESC', () => {
      this.escHeld = false;
      this.escHoldMs = 0;
      this.skipRing.clear();
    });

    this.renderPanel(PROLOGUE_PANELS[0]);
  }

  override update(_time: number, delta: number): void {
    if (!this.escHeld) return;
    this.escHoldMs += delta;
    const pct = Math.min(1, this.escHoldMs / 600);
    this.skipRing.clear();
    this.skipRing.lineStyle(3, UI_COLORS.gold, 1);
    this.skipRing.beginPath();
    this.skipRing.arc(GAME.WIDTH - 156, 34, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    this.skipRing.strokePath();
    if (pct >= 1) {
      this.escHeld = false;
      this.skipRing.clear();
      this.finishStory();
    }
  }

  private renderPanel(panel: StoryPanel): void {
    this.artContainer.removeAll(true);
    this.tweens.killTweensOf(this.artContainer);
    this.artContainer.setPosition(0, 0).setScale(1);
    this.paintTableau(panel.artTheme);

    // Slow push-in towards the centre of the painting
    if (!save.settings.reducedMotion) {
      const zoom = 1.06;
      this.tweens.add({
        targets: this.artContainer,
        scale: zoom,
        x: (-GAME.WIDTH * (zoom - 1)) / 2,
        y: -190 * (zoom - 1),
        duration: 8000,
        ease: 'Sine.easeInOut',
      });
      this.artContainer.setAlpha(0);
      this.tweens.add({ targets: this.artContainer, alpha: 1, duration: 320 });
    }

    this.titleText.setText(`${panel.title}   ${this.panelIndex + 1}/${PROLOGUE_PANELS.length}`);
    this.aiTag.setVisible(false);
    this.startTypewriter(panel.text);

    // Optional non-blocking AI flavour upgrade on final panel (§6.2 & §15)
    if (this.panelIndex === PROLOGUE_PANELS.length - 1) {
      aiController.requestUpgrade(
        'prologue:closing',
        'Write one hopeful owl-elder blessing (max 85 chars) sending young Arin to free Aqua, Frost, and Ember.',
        panel.text,
        (aiLine) => {
          if (this.scene.isActive() && this.panelIndex === PROLOGUE_PANELS.length - 1 && this.charIndex < 14) {
            this.aiTag.setVisible(true);
            this.startTypewriter(aiLine);
          }
        },
        1500,
      );
    }
  }

  /** Stage one story beat with the game's own key art. */
  private paintTableau(theme: StoryPanel['artTheme']): void {
    const cx = GAME.WIDTH / 2;
    const add = (...o: Phaser.GameObjects.GameObject[]) => this.artContainer.add(o);
    const still = save.settings.reducedMotion;

    if (theme === 'core') {
      add(addBackdrop(this, 'cavern', 0.25, 200));
      add(addLight(this, cx, 150, 0x5ee7ff, 5, 0.75));
      const rays = this.add.graphics();
      [[170, 0x3fa9ff], [330, 0x9a5cff], [630, 0xbfefff], [790, 0xff7a2f]].forEach(([x, c]) => {
        rays.lineStyle(10, c, 0.16).lineBetween(x, 260, cx, 150);
        rays.lineStyle(2, 0xffffff, 0.7).lineBetween(x, 260, cx, 150);
      });
      const core = this.add.image(cx, 150, TEX.secret).setScale(4.6);
      add(rays, core);
      if (!still) this.tweens.add({ targets: core, y: 142, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      add(
        this.add.image(330, 262, 'splash-umbra').setScale(0.88).setTint(0xb9a0ff),
        addHero(this, 170, 366, 'aqua', 1.95, { light: 0x3fa9ff }),
        addHero(this, 630, 366, 'frost', 1.95, { light: 0xbfefff, flip: true }),
        addHero(this, 790, 366, 'ember', 1.95, { light: 0xff7a2f, flip: true }),
      );
      return;
    }

    if (theme === 'betrayal') {
      add(addBackdrop(this, 'inferno', 0.45, 260));
      add(addLight(this, cx, 190, 0xd0204a, 6.5, 0.8));
      const umbra = this.add.image(cx, 206, 'splash-umbra').setScale(1.75);
      add(umbra);
      if (!still) this.tweens.add({ targets: umbra, y: 198, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        add(this.add.image(cx + Math.cos(a) * 270, 190 + Math.sin(a) * 120, TEX.fxShard).setTint(0xff5a8a).setScale(2 + (i % 3)).setAngle(i * 47));
      }
      return;
    }

    if (theme === 'shatter') {
      // Five realms as falling shards of the Core
      (['forest', 'cavern', 'aqueduct', 'citadel', 'inferno'] as const).forEach((biome, i) => {
        const x = 22 + i * 164;
        const y = 24 + (i % 2) * 26;
        const slice = this.add.container(x, y);
        for (const layer of ['sky', 'far', 'mid'] as const) {
          const img = this.add.image(-120, -20, `${biome}-${layer}`).setOrigin(0).setScale(0.66);
          slice.add(img);
        }
        const shape = this.make.graphics({}, false);
        shape.fillStyle(0xffffff).fillPoints(
          [[86, 0], [168, 70], [146, 270], [84, 330], [18, 262], [0, 64]].map(([px, py]) => new Phaser.Math.Vector2(x + px, y + py)),
          true,
        );
        slice.setMask(shape.createGeometryMask());
        const rim = this.add.graphics();
        rim.lineStyle(3, [0x7be08a, 0x9a8cff, 0x5ad8ff, 0xdff6ff, 0xff8a3a][i], 0.95).strokePoints(
          [[86, 0], [168, 70], [146, 270], [84, 330], [18, 262], [0, 64]].map(([px, py]) => new Phaser.Math.Vector2(x + px, y + py)),
          true,
        );
        add(slice, rim);
      });
      return;
    }

    if (theme === 'arin') {
      add(addBackdrop(this, 'forest', 0.1, 330));
      add(addLight(this, 606, 300, 0x5ee7ff, 4.6, 0.85));
      const shard = this.add.image(606, 300, TEX.secret).setScale(2.4);
      add(addHero(this, 360, 378, 'arin', 3, { light: 0x5ee7ff }), shard);
      if (!still) this.tweens.add({ targets: shard, y: 288, angle: 6, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return;
    }

    add(addBackdrop(this, 'citadel', 0.2, 60));
    add(addLight(this, 760, 150, 0x8a3bff, 5.4, 0.6));
    add(this.add.image(760, 186, 'splash-umbra').setScale(1.25).setTint(0x6a58a8).setAlpha(0.7));
    add(addHero(this, 300, 380, 'arin-shard', 3.1, { light: 0x5ee7ff }));
    const pip = this.add.sprite(430, 190, 'pip', 0).setScale(1.8);
    if (this.anims.exists('pip-move')) pip.play('pip-move');
    add(pip);
  }

  private startTypewriter(text: string): void {
    this.typingTimer?.remove(false);
    this.fullText = text;
    if (save.settings.textSpeed === 'instant') {
      this.charIndex = text.length;
      this.bodyText.setText(text);
      return;
    }
    this.charIndex = 0;
    this.bodyText.setText('');
    const delay = save.settings.textSpeed === 'fast' ? 12 : 22;
    this.typingTimer = this.time.addEvent({
      delay,
      repeat: Math.max(0, text.length - 1),
      callback: () => {
        this.charIndex += 1;
        this.bodyText.setText(this.fullText.slice(0, this.charIndex));
      },
    });
  }

  private onAdvance(): void {
    if (this.charIndex < this.fullText.length) {
      this.typingTimer?.remove(false);
      this.charIndex = this.fullText.length;
      this.bodyText.setText(this.fullText);
      return;
    }
    audio.playSfx('ui-confirm');
    this.panelIndex += 1;
    if (this.panelIndex >= PROLOGUE_PANELS.length) {
      this.finishStory();
    } else {
      this.renderPanel(PROLOGUE_PANELS[this.panelIndex]);
    }
  }

  private finishStory(): void {
    this.typingTimer?.remove(false);
    save.markStorySeen('prologue');
    router.transitionTo(this, this.returnTo, undefined, 'crystal-shard', 180);
  }
}
