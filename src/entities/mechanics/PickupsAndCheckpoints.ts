import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { CharacterId, ElementType } from '@/types';
import { audio } from '@/views/audio/AudioView';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Heart Crystal Pickup (`pickup.heart` — §10.1):
 * +1 life up to cap 5; at cap 5 converts into +10 crystals with toast.
 */
export class HeartCrystal extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private collected = false;
  private readonly pickupKey: string;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.heart);
    this.pickupKey = `heart:${Math.round(x)},${Math.round(y)}`;
    if (gameState.collectedKeys.has(this.pickupKey)) {
      this.collected = true;
      return;
    }

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.hearts.add(this);

    this.setDepth(DEPTH.items);
    this.body.setAllowGravity(false);
    this.body.setCircle(11, 3, 3);

    if (!save.settings.reducedMotion) {
      scene.tweens.add({
        targets: this,
        y: y - 5,
        duration: 760,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    gameState.collectedKeys.add(this.pickupKey);
    this.body.enable = false;
    audio.playSfx('heart');
    gameState.collectHeart();

    this.scene.tweens.add({
      targets: this,
      y: this.y - 20,
      scale: 1.4,
      alpha: 0,
      duration: 220,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}

/**
 * Hidden Secret Core Fragment (`pickup.secret` — §5.5 & §12.1):
 * One hidden off the main route in each level.
 */
export class SecretShard extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private collected = false;
  private readonly pickupKey: string;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.secret);
    this.pickupKey = `secret:${Math.round(x)},${Math.round(y)}`;
    if (gameState.collectedKeys.has(this.pickupKey)) {
      this.collected = true;
      return;
    }

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.secrets.add(this);

    this.setDepth(DEPTH.items);
    this.body.setAllowGravity(false);
    this.body.setCircle(12, 2, 2);

    if (!save.settings.reducedMotion) {
      scene.tweens.add({
        targets: this,
        y: y - 6,
        angle: 8,
        duration: 850,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  collect(levelId: string): boolean {
    if (this.collected) return false;
    this.collected = true;
    gameState.collectedKeys.add(this.pickupKey);
    this.body.enable = false;
    audio.playSfx('secret');
    gameState.collectSecret(levelId);
    save.markSecretFound(levelId);

    this.scene.tweens.add({
      targets: this,
      y: this.y - 24,
      scale: 1.5,
      alpha: 0,
      duration: 260,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}

/**
 * Dormant Crystal Checkpoint Shrine (`checkpoint.shrine` — §10.3):
 * Max 3 per level enforced by level validation & CheckpointModel.
 */
export class CheckpointShrine extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;
  readonly checkpointIndex: number;
  readonly tileX: number;
  readonly tileY: number;
  activated = false;

  constructor(scene: GameScene, x: number, y: number, index: number, tileX: number, tileY: number) {
    super(scene, x, y - 8, TEX.checkpointOff);
    this.checkpointIndex = index;
    this.tileX = tileX;
    this.tileY = tileY;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.checkpoints.add(this);

    this.setDepth(DEPTH.items);
    this.body.setSize(28, 44);
    this.body.updateFromGameObject();

    if (gameState.activeCheckpointIndex >= index) {
      this.setActivatedVisual();
    }
  }

  setActivatedVisual(): void {
    this.activated = true;
    this.setTexture(TEX.checkpointOn);
  }
}

/**
 * Mid-L2 Crystal Dash Shrine (`crystal.shrine` — §7 & §12.2):
 * Permanently unlocks Arin's 8-direction Crystal Dash.
 */
export class CrystalDashShrine extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private triggered = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y - 8, TEX.crystalShrine);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.shrines.add(this);
    this.setDepth(DEPTH.items);
    this.body.setSize(30, 44);
    this.body.updateFromGameObject();
  }

  awaken(scene: GameScene): void {
    if (this.triggered) return;
    this.triggered = true;
    save.unlockCrystalDash();
    audio.playSfx('unlock-fanfare');
    scene.player.refillDash();
    scene.notifyAbilityUnlocked(
      'Crystal Dash Awakened! Press SHIFT (or RB) to dash in 8 directions!',
    );
  }
}

/**
 * Trapped Guardian Prison (`guardian.prison` — §8 & §12.2):
 * Frees Aqua (L2), Frost (L3), or Ember (L4) when its seal count reaches 0
 * or when hit directly by the matching elemental burst / dash!
 */
export class GuardianPrison
  extends Phaser.Physics.Arcade.Sprite
  implements ElementReactive
{
  declare body: Phaser.Physics.Arcade.StaticBody;
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[];
  readonly guardian: Exclude<CharacterId, 'arin'>;
  readonly linkId: string;
  private remainingSeals: number;
  private freed = false;
  private trappedHero: Phaser.GameObjects.Sprite;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: { guardian: Exclude<CharacterId, 'arin'>; linkId?: string; seals?: number },
  ) {
    super(scene, x, y - 12, TEX.prison);
    this.guardian = options.guardian;
    this.linkId = options.linkId ?? `prison-${options.guardian}`;
    this.remainingSeals = Math.max(1, options.seals ?? 1);
    this.acceptedElements =
      this.guardian === 'aqua'
        ? ['crystal']
        : this.guardian === 'frost'
          ? ['water']
          : ['ice', 'fire'];

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.registerReactive(this);
    scene.registerLinkedTarget(this.linkId, () => this.decrementSeal());

    const tint =
      this.guardian === 'aqua'
        ? 0x5ee7ff
        : this.guardian === 'frost'
          ? 0x3fa9ff
          : 0xbfefff;
    this.setTint(tint).setDepth(DEPTH.npcs + 1);

    this.trappedHero = scene.add
      .sprite(x, y - 10, `hero-${this.guardian}`, 0)
      .setDepth(DEPTH.npcs);

    this.body.setSize(44, 52);
    this.body.updateFromGameObject();
  }

  onElement(element: ElementType): boolean {
    if (this.freed) return true;
    if (!this.acceptedElements.includes(element)) return false;
    this.decrementSeal();
    return true;
  }

  decrementSeal(): void {
    if (this.freed) return;
    this.remainingSeals -= 1;
    audio.playSfx('checkpoint');
    if (this.remainingSeals <= 0) {
      this.freed = true;
      this.trappedHero.destroy();
      const gs = this.scene as GameScene;
      gs.completeLevelWithGuardianUnlock(this.guardian);
      this.destroy();
    }
  }
}
