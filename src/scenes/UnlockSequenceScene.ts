import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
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
import { Panel } from '@/views/ui/components/Panel';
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
    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI_COLORS.bgBase).setOrigin(0);

    // Arena floor for micro-tutorial
    this.add
      .rectangle(GAME.WIDTH / 2, 344, 620, 18, 0x352e63, 1)
      .setStrokeStyle(2, cfg.accent, 0.85);

    // Shattering prison visual
    const prison = this.add.image(GAME.WIDTH / 2 - 120, 304, TEX.prison).setTint(cfg.accent);
    this.heroSprite = this.add
      .sprite(GAME.WIDTH / 2 - 120, 308, cfg.textureKey, 0)
      .setScale(2.4);
    if (this.anims.exists(`${this.guardianId}-idle`)) {
      this.heroSprite.play(`${this.guardianId}-idle`);
    }

    this.tweens.add({
      targets: prison,
      scale: 1.7,
      alpha: 0,
      duration: 520,
      ease: 'Back.easeIn',
      onComplete: () => prison.destroy(),
    });

    const targetTex =
      this.guardianId === 'aqua'
        ? TEX.firepotLit
        : this.guardianId === 'frost'
          ? TEX.saw
          : TEX.obsidianWall;
    this.targetProp = this.add
      .image(GAME.WIDTH / 2 + 140, 308, targetTex)
      .setScale(1.8)
      .setVisible(false);

    // Power reveal splash card
    this.revealSplash = this.add.container(GAME.WIDTH / 2, 132);
    const splashPanel = new Panel(this, 0, 0, 520, 112, { accent: cfg.accent });
    this.children.remove(splashPanel);
    const port = this.add.image(-198, 0, cfg.portraitKey).setScale(1.8);
    const title = this.add
      .text(-140, -34, `${cfg.name.toUpperCase()} AWAKENS!`, {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: cfg.accentHex,
      })
      .setOrigin(0, 0);
    const sub = this.add
      .text(-140, 0, `${cfg.title}   ·   ${cfg.abilities[0]?.name ?? 'Elemental Mastery'}`, {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: UI_COLORS.textHex,
      })
      .setOrigin(0, 0);
    this.revealSplash.add([splashPanel, port, title, sub]);

    this.promptLabel = this.add
      .text(GAME.WIDTH / 2, 232, '', {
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
    this.promptLabel
      .setText(`MICRO-TRIAL: Press [${keyGlyph}] to cast ${ability?.name ?? 'Ability'}!`)
      .setVisible(true);
  }

  private castTutorialAbility(): void {
    if (this.stage !== 'trial') return;
    this.stage = 'done';

    const cfg = CHARACTERS[this.guardianId];
    audio.playSfx(cfg.abilities[0]?.sfx ?? 'unlock-fanfare');

    // Beam projectile from Guardian to target prop
    const beam = this.add
      .circle(this.heroSprite.x + 28, this.heroSprite.y, 12, cfg.accent, 1);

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
          this.targetProp.setAlpha(0.2).setScale(0.6);
        }

        this.promptLabel
          .setText(`${cfg.name} Joined the Party!`)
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
