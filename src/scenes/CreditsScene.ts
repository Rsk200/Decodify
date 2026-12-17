import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { router } from '@/routes/SceneRouter';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { addBackdrop, addDrift, addHero } from '@/views/ui/cinema';
import { UI_COLORS } from '@/views/ui/theme';

const CREDIT_LINES = [
  'DECODIFY',
  'THE FIVE GUARDIANS — RISE OF THE LOST KINGDOM',
  '',
  '— DECODE DECEMBER HACKATHON BUILD —',
  '',
  'THE GUARDIANS',
  'Arin · Crystal Guardian of the Fifth Seat',
  'Aqua · Guardian of Tides',
  'Frost · Warden of the Glacier',
  'Ember · Champion of the Forge',
  'Pip · Adaptive Crystal Companion',
  'Elder Lumen · Keeper of the Chronicle',
  'Umbra · The Fallen Shadow King',
  '',
  'ENGINEERING & DESIGN',
  'Rabbi Sadnan Khan (@Rsk200)',
  'Mohammad Talha (@Talha01-cyber)',
  'Rakibul Hasan (@sojunrakib)',
  '',
  'ARCHITECTURE & ENGINE',
  'Built on Phaser 3.90 + TypeScript + Vite',
  'Strict Model-View-Controller (MVC) Architecture',
  '',
  'ART & AUDIO',
  'Every character, realm and effect painted in code by the team',
  'Original Web Audio music and sound effects',
  'Cinzel by Natanael Gama and Rajdhani by Indian Type Foundry (SIL OFL)',
  'Starter Kit Baseline by Forkship / Decode December Organizers',
  '',
  'Thank you for playing!',
];

/**
 * Scrolling, skippable Credits Scene (§4 & §6.5).
 */
export class CreditsScene extends Phaser.Scene {
  private container!: Phaser.GameObjects.Container;
  private returnTo: string = SCENES.TITLE;

  constructor() {
    super(SCENES.CREDITS);
  }

  create(data?: { returnTo?: string }): void {
    this.returnTo = data?.returnTo ?? SCENES.TITLE;
    router.revealIn(this, 160);
    audio.playMusic('ending');

    addBackdrop(this, 'aqueduct', 0.6, 200);
    addDrift(this);
    addHero(this, 112, 500, 'arin-awakened', 2.7, { light: 0x5ee7ff });
    addHero(this, GAME.WIDTH - 112, 440, 'ember', 2.3, { light: 0xff7a2f, flip: true });

    this.container = this.add.container(GAME.WIDTH / 2, GAME.HEIGHT + 24);
    CREDIT_LINES.forEach((line, idx) => {
      const isHeader = line === line.toUpperCase() && line.length > 0;
      const t = this.add
        .text(0, idx * 30, line, {
          fontFamily: isHeader ? GAME.DISPLAY_FONT : GAME.FONT,
          fontSize: idx === 0 ? '46px' : isHeader ? '19px' : '18px',
          fontStyle: isHeader ? 'bold' : 'normal',
          color: idx === 0 ? UI_COLORS.goldHex : isHeader ? UI_COLORS.crystalCyanHex : UI_COLORS.textHex,
        })
        .setOrigin(0.5);
      if (idx === 0) t.y -= 18;
      this.container.add(t);
    });

    new Button(this, GAME.WIDTH - 96, GAME.HEIGHT - 36, 'Return (ESC)', {
      width: 148,
      height: 34,
      primary: true,
      onClick: () => this.exitCredits(),
    });

    this.input.keyboard?.on('keydown-ESC', () => this.exitCredits());
    this.input.keyboard?.on('keydown-ENTER', () => this.exitCredits());
    this.input.keyboard?.on('keydown-SPACE', () => this.exitCredits());
  }

  override update(_time: number, delta: number): void {
    this.container.y -= (delta / 1000) * 44;
    if (this.container.y < -CREDIT_LINES.length * 30 - 60) {
      this.exitCredits();
    }
  }

  private exitCredits(): void {
    router.transitionTo(this, this.returnTo, undefined, 'fade', 150);
  }
}
