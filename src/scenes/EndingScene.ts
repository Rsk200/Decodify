import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { TEX } from '@/core/textures';
import { CHAPTER_TWO_TEASER_LINES, REUNION_EPILOGUE_LINES } from '@/models/dialogue';
import { router } from '@/routes/SceneRouter';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { DialogueBox } from '@/views/ui/components/DialogueBox';
import { addBackdrop, addDrift, addHero, addHeading, addLight } from '@/views/ui/cinema';
import { UI_COLORS } from '@/views/ui/theme';

/**
 * Ending & Chapter Two Teaser Scene (§3 & §12.2):
 *  1. Reunion Cinematic: Arin (awakened Crystal Guardian), Aqua, Frost, and Ember
 *     converge four elemental beams to restore the Crystal Core and re-colour the 5 realms.
 *  2. Heartfelt epilogue (1 line per Guardian).
 *  3. Chapter Two Teaser: Umbra's crown splits and a shadow wisp escapes into a 6th fog realm:
 *     "The Core was never the only one."
 */
export class EndingScene extends Phaser.Scene {
  private teaserMode = false;
  private teaserIdx = 0;
  private teaserText!: Phaser.GameObjects.Text;
  private title!: Phaser.GameObjects.Text;
  private stageArt!: Phaser.GameObjects.Container;

  constructor() {
    super(SCENES.ENDING);
  }

  create(): void {
    this.teaserMode = false;
    this.teaserIdx = 0;
    save.markStorySeen('ending');

    router.revealIn(this, 200);
    audio.playMusic('ending');

    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05040c).setOrigin(0);
    this.stageArt = this.add.container(0, 0);
    const cx = GAME.WIDTH / 2;
    const still = save.settings.reducedMotion;

    // Colour returns to the realms, one after another, behind the five seats
    const night = addBackdrop(this, 'forest', 0.1, 200);
    this.stageArt.add(night);
    const shade = this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05040c, 0.75).setOrigin(0);
    this.stageArt.add(shade);
    this.tweens.add({ targets: shade, fillAlpha: 0.22, duration: still ? 10 : 2400, ease: 'Sine.easeOut' });
    addDrift(this);

    this.stageArt.add(addLight(this, cx, 150, 0x8ff4ff, 6.4, 0.85));
    const heroes = [
      { look: 'aqua', x: 170, tint: 0x3fa9ff, flip: false, s: 2.3 },
      { look: 'frost', x: 790, tint: 0xbfefff, flip: true, s: 2.3 },
      { look: 'ember', x: 660, tint: 0xff7a2f, flip: true, s: 2.3 },
      { look: 'arin-awakened', x: 350, tint: 0x5ee7ff, flip: false, s: 2.75 },
    ] as const;
    const beams = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    heroes.forEach((h) => {
      for (const [w, a] of [[16, 0.12], [8, 0.25], [2.4, 0.95]] as const) {
        beams.lineStyle(w, w < 3 ? 0xffffff : h.tint, a).lineBetween(h.x + (h.flip ? -36 : 36), 388 - h.s * 46, cx, 150);
      }
    });
    this.stageArt.add(beams);
    if (!still) this.tweens.add({ targets: beams, alpha: 0.55, duration: 900, yoyo: true, repeat: -1 });
    const core = this.add.image(cx, 150, TEX.secret).setScale(4.4);
    this.stageArt.add(core);
    if (!still) this.tweens.add({ targets: core, y: 142, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    heroes.forEach((h) => this.stageArt.add(addHero(this, h.x, 388, h.look, h.s, { light: h.tint, flip: h.flip })));

    this.title = addHeading(this, cx, 36, 'THE CRYSTAL CORE RESTORED', 32);

    new Button(this, GAME.WIDTH - 86, 34, 'Skip »', {
      width: 112,
      height: 32,
      onClick: () => this.goCredits(),
    });

    this.teaserText = this.add
      .text(GAME.WIDTH / 2, 440, '', {
        fontFamily: GAME.FONT,
        fontSize: '26px',
        fontStyle: 'bold',
        stroke: '#05040c',
        strokeThickness: 6,
        color: UI_COLORS.textHex,
        align: 'center',
        wordWrap: { width: 680 },
      })
      .setOrigin(0.5)
      .setDepth(10)
      .setVisible(false);

    const box = new DialogueBox(this);
    box.start(REUNION_EPILOGUE_LINES, () => this.startChapterTwoTeaser());

    this.input.keyboard?.on('keydown-SPACE', () => {
      if (this.teaserMode) this.advanceTeaser();
    });
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (this.teaserMode) this.advanceTeaser();
    });
  }

  private startChapterTwoTeaser(): void {
    this.teaserMode = true;
    this.tweens.killTweensOf(this.stageArt.list);
    this.stageArt.removeAll(true);
    this.title.setText('');

    // Umbra's fallen crown, and a living shadow slipping away into the sixth fog
    const still = save.settings.reducedMotion;
    this.stageArt.add(addBackdrop(this, 'inferno', 0.62, 320));
    this.stageArt.add(addLight(this, 640, 180, 0x8a3bff, 6, 0.6));
    const ghost = this.add.image(640, 210, 'splash-umbra').setScale(1.6).setTint(0x3a2468).setAlpha(0.75);
    this.stageArt.add(ghost);
    if (!still) this.tweens.add({ targets: ghost, alpha: 0.15, x: 740, scale: 1.9, duration: 5200, ease: 'Sine.easeInOut' });

    const crown = (dir: -1 | 1) => {
      const g = this.add.graphics({ x: 330 + dir * 22, y: 356 }).setAngle(dir * 16);
      const p = [[0, 0], [dir * 58, 0], [dir * 68, -46], [dir * 44, -22], [dir * 32, -58], [dir * 16, -24], [dir * 4, -66], [dir * -4, -38], [dir * 5, -20]].map(
        ([x, y]) => new Phaser.Math.Vector2(x, y),
      );
      g.fillStyle(0x4a3418, 1).fillPoints(p, true);
      g.lineStyle(2.5, 0xffc766, 1).strokePoints(p, true);
      g.fillStyle(0xd0204a, 1).fillCircle(dir * 25, -10, 5);
      return g;
    };
    this.stageArt.add([this.add.ellipse(330, 362, 190, 22, 0x000000, 0.55), crown(-1), crown(1)]);
    if (!still) {
      this.add.particles(330, 330, TEX.particle, {
        speedY: { min: -70, max: -20 }, speedX: { min: 6, max: 60 }, lifespan: 2600, frequency: 60,
        scale: { start: 2.2, end: 0 }, alpha: { start: 0.8, end: 0 }, tint: [0x9b5de5, 0x4a1f8a], blendMode: Phaser.BlendModes.ADD,
      });
    }

    this.teaserText.setVisible(true).setText(CHAPTER_TWO_TEASER_LINES[0]);
  }

  private advanceTeaser(): void {
    audio.playSfx('ui-confirm');
    this.teaserIdx += 1;
    if (this.teaserIdx >= CHAPTER_TWO_TEASER_LINES.length) {
      this.goCredits();
      return;
    }
    this.teaserText.setText(CHAPTER_TWO_TEASER_LINES[this.teaserIdx]);
  }

  private goCredits(): void {
    router.transitionTo(this, SCENES.CREDITS, { returnTo: SCENES.TITLE }, 'fade', 220);
  }
}
