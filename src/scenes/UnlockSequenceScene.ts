import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { HERO_ORIGIN_Y } from '@/content/player';
import { TEX } from '@/core/textures';
import { CHARACTERS } from '@/models/characters';
import { UNLOCK_DIALOGUES } from '@/models/dialogue';
import { router } from '@/routes/SceneRouter';
import { formatKeyGlyph, input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId, RunResult } from '@/types';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { DialogueBox } from '@/views/ui/components/DialogueBox';
import { addBackdrop, addDrift, addHero, addHeading, addLight } from '@/views/ui/cinema';
import { UI_COLORS } from '@/views/ui/theme';

interface UnlockSceneData {
  guardian: Exclude<CharacterId, 'arin'>;
  result: RunResult;
}

/**
 * Guardian Unlock Sequence (§8 — <= 40 s, skippable without ever losing the unlock/save):
 *  1. Camera focus on trapped Guardian & prism shatter
 *  2. 4-line personality dialogue
 *  3. Power reveal splash (portrait, name, title, accent flare)
 *  4. Playable micro-tutorial prompt ("Press E — Tide Pulse / Freeze Ray / Fire Blast")
 *  5. Immediate save + "Guardian Joined!" toast -> ResultScene
 */
export class UnlockSequenceScene extends Phaser.Scene {
  private guardianId: Exclude<CharacterId, 'arin'> = 'aqua';
  private runResult!: RunResult;
  private stage: 'dialogue' | 'trial' | 'done' = 'dialogue';
  private heroSprite!: Phaser.GameObjects.Sprite;
  private targetProp!: Phaser.GameObjects.Image;
  private promptLabel!: Phaser.GameObjects.Text;
  private revealSplash!: Phaser.GameObjects.Container;

  constructor() {
    super(SCENES.UNLOCK_SEQUENCE);
  }

  create(data: UnlockSceneData): void {
    this.guardianId = data.guardian ?? 'aqua';
    this.runResult = data.result;
    this.stage = 'dialogue';

    // Guarantee unlock is persisted immediately even if player skips or reloads (§3 & §8)
    save.unlockCharacter(this.guardianId);

    router.revealIn(this, 160);
    audio.playSfx('unlock-fanfare');

    const cfg = CHARACTERS[this.guardianId];
    const biome = ({ aqua: 'cavern', frost: 'aqueduct', ember: 'citadel' } as const)[this.guardianId];
    addBackdrop(this, biome, 0.42, 180);
    addDrift(this, [cfg.accent, 0xffffff]);

    // Stone dais under the Guardian
    const floor = this.add.graphics();
    floor.fillStyle(0x0a0714, 0.9).fillRect(0, 372, GAME.WIDTH, 168);
    floor.fillStyle(cfg.accent, 0.8).fillRect(0, 372, GAME.WIDTH, 2);
    floor.fillGradientStyle(cfg.accent, cfg.accent, cfg.accent, cfg.accent, 0.2, 0.2, 0, 0).fillRect(0, 374, GAME.WIDTH, 40);

    // Key art on the left, playable-scale hero on the dais for the trial
    addLight(this, 250, 220, cfg.accent, 5.4, 0.7);
    const art = addHero(this, 250, 372, this.guardianId, 3.1, { light: cfg.accent });
    this.heroSprite = this.add
      .sprite(470, 372 - 15 * 1.6, cfg.textureKey, 0)
      .setOrigin(0.5, HERO_ORIGIN_Y)
      .setScale(1.6)
      .setVisible(false)
      .play(`${this.guardianId}-idle`);

    // The prism bursts
    const prison = this.add.image(250, 372, TEX.prison).setOrigin(0.5, 1).setTint(cfg.accent).setScale(2.6);
    const still = save.settings.reducedMotion;
    this.tweens.add({
      targets: prison,
      x: still ? 250 : { from: 246, to: 254 },
      duration: 50,
      yoyo: true,
      repeat: 5,
      onComplete: () => {
        prison.destroy();
        audio.playSfx('spring');
        if (still) return;
        this.add
          .particles(250, 250, TEX.fxShard, {
            speed: { min: 160, max: 520 },
            lifespan: { min: 500, max: 1100 },
            gravityY: 420,
            rotate: { min: 0, max: 360 },
            scale: { start: 2.2, end: 0 },
            tint: [cfg.accent, 0xffffff],
            emitting: false,
          })
          .explode(46);
        const ring = this.add.image(250, 250, TEX.fxRing).setTint(cfg.accent).setScale(0.4).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: ring, scale: 7, alpha: 0, duration: 620, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
        this.tweens.add({ targets: art, scale: { from: 1.08, to: 1 }, duration: 420, ease: 'Back.easeOut' });
        this.cameras.main.flash(160, 255, 255, 255);
      },
    });

    const targetTex =
      this.guardianId === 'aqua' ? TEX.firepotLit : this.guardianId === 'frost' ? TEX.saw : TEX.obsidianWall;
    this.targetProp = this.add.image(800, 372, targetTex).setOrigin(0.5, 1).setScale(1.7).setVisible(false);

    // Power reveal
    this.revealSplash = this.add.container(660, 108);
    const name = addHeading(this, 0, 0, cfg.name.toUpperCase(), 62, ['#ffffff', cfg.accentHex, '#ffffff', cfg.accentHex]);
    const sub = this.add
      .text(0, 50, `${cfg.title}`, { fontFamily: GAME.FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffe6a8', stroke: '#150b22', strokeThickness: 5 })
      .setOrigin(0.5);
    const powers = this.add
      .text(0, 82, cfg.abilities.map((a) => a.name).join('     '), { fontFamily: GAME.FONT, fontSize: '24px', color: '#ffffff', stroke: '#150b22', strokeThickness: 4 })
      .setOrigin(0.5);
    this.revealSplash.add([name, sub, powers]);
    if (!still) {
      this.revealSplash.setAlpha(0);
      this.tweens.add({ targets: this.revealSplash, alpha: 1, x: { from: 760, to: 660 }, duration: 460, delay: 520, ease: 'Cubic.easeOut' });
    }

    this.promptLabel = this.add
      .text(640, 428, '', {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: UI_COLORS.goldHex,
      })
      .setOrigin(0.5)
      .setVisible(false);

    new Button(this, GAME.WIDTH - 86, 34, 'Skip »', {
      width: 112,
      height: 32,
      onClick: () => this.completeUnlock(),
    });

    const box = new DialogueBox(this);
    box.start(UNLOCK_DIALOGUES[this.guardianId], () => this.beginMicroTutorial());

    this.input.keyboard?.on('keydown-E', () => this.castTutorialAbility());
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (this.stage === 'trial') this.castTutorialAbility();
    });
    this.input.keyboard?.on('keydown-SPACE', () => {
      if (this.stage === 'trial') this.castTutorialAbility();
    });
  }

  override update(): void {
    if (this.stage === 'trial' && input.consumePrimary()) {
      this.castTutorialAbility();
    }
  }

  private beginMicroTutorial(): void {
    if (this.stage !== 'dialogue') return;
    this.stage = 'trial';
    const cfg = CHARACTERS[this.guardianId];
    const ability = cfg.abilities[0];
    const keyGlyph = formatKeyGlyph(save.settings.bindings.primary);

    this.targetProp.setVisible(true);
    this.heroSprite.setVisible(true);
    this.promptLabel
      .setText(`Press [${keyGlyph}] to cast ${ability?.name ?? 'Ability'}`)
      .setVisible(true);
  }

  private castTutorialAbility(): void {
    if (this.stage !== 'trial') return;
    this.stage = 'done';

    const cfg = CHARACTERS[this.guardianId];
    audio.playSfx(cfg.abilities[0]?.sfx ?? 'unlock-fanfare');

    // Beam projectile from Guardian to target prop
    this.heroSprite.play(`${this.guardianId}-cast`);
    const beam = this.add
      .image(this.heroSprite.x + 50, this.heroSprite.y - 8, TEX.fxBolt)
      .setTint(cfg.accent)
      .setScale(1.8)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.tweens.add({
      targets: beam,
      x: this.targetProp.x,
      duration: 240,
      onComplete: () => {
        beam.destroy();
        audio.playSfx('unlock-fanfare');
        if (this.guardianId === 'aqua') {
          this.targetProp.setTexture(TEX.firepotOut);
        } else if (this.guardianId === 'frost') {
          this.targetProp.setTexture(TEX.sawFrozen);
        } else {
          this.targetProp.setVisible(false);
          this.add
            .particles(800, 330, TEX.fxShard, { speed: { min: 80, max: 300 }, gravityY: 600, lifespan: 800, scale: { start: 2, end: 0 }, tint: [0x3a2030, 0xff7a2f], emitting: false })
            .explode(24);
        }

        this.promptLabel
          .setText(`${cfg.name} joins the fight!`)
          .setColor(UI_COLORS.successHex);

        this.time.delayedCall(750, () => this.completeUnlock());
      },
    });
  }

  private completeUnlock(): void {
    save.unlockCharacter(this.guardianId);
    router.transitionTo(this, SCENES.RESULT, this.runResult, 'crystal-shard', 160);
  }
}
