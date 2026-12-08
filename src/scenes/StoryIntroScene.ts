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
import { UI_COLORS } from '@/views/ui/theme';

/**
 * Story Intro Scene (§6.2):
 * Narrator Elder Lumen presents 5 illustrated panels with slow Ken Burns pan,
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

    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI_COLORS.bgBase).setOrigin(0);

    // Illustrated viewport frame
    new Panel(this, GAME.WIDTH / 2, 200, 680, 250, { accent: UI_COLORS.crystalCyan });
    this.artContainer = this.add.container(GAME.WIDTH / 2, 200);

    // Narrator dialogue panel
    new Panel(this, GAME.WIDTH / 2, 424, 760, 140, { accent: UI_COLORS.gold });
    this.add.image(GAME.WIDTH / 2 - 328, 424, 'portrait-lumen').setScale(1.45);

    this.titleText = this.add
      .text(GAME.WIDTH / 2 - 280, 368, '', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0, 0);

    this.aiTag = this.add
      .text(GAME.WIDTH / 2 + 356, 368, '✦ AI', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: UI_COLORS.crystalCyanHex,
      })
      .setOrigin(1, 0)
      .setVisible(false);

    this.bodyText = this.add
      .text(GAME.WIDTH / 2 - 280, 398, '', {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        color: UI_COLORS.textHex,
        wordWrap: { width: 620 },
        lineSpacing: 6,
      })
      .setOrigin(0, 0);

    this.add
      .text(GAME.WIDTH / 2 + 356, 474, 'SPACE / ENTER · Next   |   Hold ESC · Skip', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: UI_COLORS.mutedHex,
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
    this.artContainer.setPosition(GAME.WIDTH / 2, 200).setScale(1);

    // Draw custom procedural illustration for each prologue beat
    const bg = this.add.rectangle(0, 0, 660, 232, 0x181533, 1);
    this.artContainer.add(bg);

    if (panel.artTheme === 'core') {
      const glow = this.add.circle(0, 0, 62, 0x5ee7ff, 0.2);
      const core = this.add.image(0, 0, TEX.crystalNode).setScale(2.8);
      this.artContainer.add([glow, core]);
      ['hero-arin', 'hero-aqua', 'hero-frost', 'hero-ember'].forEach((k, idx) => {
        const angle = (idx / 4) * Math.PI * 2;
        this.artContainer.add(
          this.add.sprite(Math.cos(angle) * 145, Math.sin(angle) * 58, k, 0).setScale(2),
        );
      });
    } else if (panel.artTheme === 'betrayal') {
      const aura = this.add.circle(0, 4, 76, 0xff5a6e, 0.22);
      const umbra = this.add.sprite(0, 6, TEX.umbra, 2).setScale(2.2);
      this.artContainer.add([aura, umbra]);
    } else if (panel.artTheme === 'shatter') {
      for (let i = 0; i < 9; i++) {
        const sx = -200 + i * 50;
        const sy = ((i % 3) - 1) * 44;
        this.artContainer.add(
          this.add
            .image(sx, sy, TEX.coin)
            .setScale(1.4)
            .setTint([0x5ee7ff, 0x3fa9ff, 0xbfefff, 0xff7a2f][i % 4]),
        );
      }
    } else if (panel.artTheme === 'arin') {
      const ground = this.add.rectangle(0, 74, 480, 14, 0x45b56b, 0.85);
      const arin = this.add.sprite(-60, 40, 'hero-arin', 1).setScale(2.8);
      const shard = this.add.image(56, 44, TEX.secret).setScale(1.6);
      this.artContainer.add([ground, arin, shard]);
    } else {
      const goal = this.add.image(140, 26, TEX.goal).setScale(1.3);
      const arin = this.add.sprite(-110, 46, 'hero-arin', 2).setScale(2.6);
      const pip = this.add.image(-70, 16, TEX.pip).setScale(1.5);
      this.artContainer.add([goal, arin, pip]);
    }

    // Gentle Ken Burns pan
    if (!save.settings.reducedMotion) {
      this.tweens.add({
        targets: this.artContainer,
        scale: 1.045,
        x: GAME.WIDTH / 2 + (this.panelIndex % 2 === 0 ? 10 : -10),
        duration: 7500,
        ease: 'Sine.easeInOut',
      });
    }

    this.titleText.setText(`${panel.speaker.toUpperCase()}  ·  ${panel.title} (${this.panelIndex + 1}/${PROLOGUE_PANELS.length})`);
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
