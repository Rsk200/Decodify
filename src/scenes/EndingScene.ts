import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { TEX } from '@/core/textures';
import { CHAPTER_TWO_TEASER_LINES, REUNION_EPILOGUE_LINES } from '@/models/dialogue';
import { router } from '@/routes/SceneRouter';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { DialogueBox } from '@/views/ui/components/DialogueBox';
import { Panel } from '@/views/ui/components/Panel';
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

    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI_COLORS.bgBase).setOrigin(0);
    this.stageArt = this.add.container(GAME.WIDTH / 2, 204);

    // Restored Crystal Core + 4 converging Guardian beams
    const realmColors = [0x45b56b, 0x5ee7ff, 0x3fa9ff, 0xbfefff, 0xff7a2f];
    realmColors.forEach((col, i) => {
      const orb = this.add.circle(-220 + i * 110, -110, 16, col, 0.25);
      this.stageArt.add(orb);
      this.tweens.add({
        targets: orb,
        alpha: 0.92,
        scale: 1.25,
        delay: i * 260,
        duration: 500,
      });
    });

    const core = this.add.image(0, -18, TEX.secret).setScale(3.1);
    const coreHalo = this.add.circle(0, -18, 54, UI_COLORS.crystalCyan, 0.24);
    this.stageArt.add([coreHalo, core]);

    const heroes: Array<{ key: string; x: number; beam: number }> = [
      { key: 'hero-arin', x: -195, beam: 0x5ee7ff },
      { key: 'hero-aqua', x: -75, beam: 0x3fa9ff },
      { key: 'hero-frost', x: 75, beam: 0xbfefff },
      { key: 'hero-ember', x: 195, beam: 0xff7a2f },
    ];

    const beamGfx = this.add.graphics();
    this.stageArt.add(beamGfx);
    heroes.forEach((h) => {
      beamGfx.lineStyle(3, h.beam, 0.8);
      beamGfx.lineBetween(h.x, 56, 0, -18);
      const sp = this.add.sprite(h.x, 64, h.key, 0).setScale(2.3);
      this.stageArt.add(sp);
    });

    this.add
      .text(GAME.WIDTH / 2, 34, 'THE CRYSTAL CORE RESTORED', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0.5);

    new Button(this, GAME.WIDTH - 86, 34, 'Skip »', {
      width: 112,
      height: 32,
      onClick: () => this.goCredits(),
    });

    this.teaserText = this.add
      .text(GAME.WIDTH / 2, 340, '', {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        fontStyle: 'italic',
        color: UI_COLORS.textHex,
        align: 'center',
        wordWrap: { width: 680 },
      })
      .setOrigin(0.5)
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
    this.stageArt.removeAll(true);

    // Cracked crown + escaping shadow wisp into sixth fog horizon (§3)
    const fogPanel = new Panel(this, 0, -10, 560, 176, { accent: 0x9b94c9 });
    this.children.remove(fogPanel);
    const crownL = this.add.rectangle(-16, 12, 22, 12, UI_COLORS.gold, 1).setAngle(-18);
    const crownR = this.add.rectangle(18, 14, 22, 12, UI_COLORS.gold, 1).setAngle(22);
    const shadowWisp = this.add.circle(4, 0, 10, 0x9b5de5, 0.9);

    this.stageArt.add([fogPanel, crownL, crownR, shadowWisp]);
    this.tweens.add({
      targets: shadowWisp,
      x: 210,
      y: -48,
      alpha: 0.25,
      duration: 2800,
      repeat: -1,
    });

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
