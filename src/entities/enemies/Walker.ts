import { creatureOrigin } from '@/content/player';
import { CREATURES } from '@/art/manifest';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import type { ElementType } from '@/types';
import { audio } from '@/views/audio/AudioView';
import type { GameScene } from '@/scenes/GameScene';

/** Enemies that Frost can turn into a solid step. */
export interface Freezable {
  readonly isFrozen: boolean;
}

/**
 * Shadow Husk (`enemy.walker`): an armoured beetle that turns at walls & ledges.
 *  - Stomp or strike it
 *  - Frost's Freeze Ray (`ice`) freezes it solid into a safe stepping block for 3 s!
 *  - Ember's Fire Blast (`fire`) defeats it at range!
 */
export class Walker extends Enemy implements ElementReactive, Freezable {
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['ice', 'fire'];
  private dir = -1;
  private frozenUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.walker, 0);
    this.setOrigin(...creatureOrigin('walker'));
    const { ox, oy } = CREATURES.walker;
    this.body.setSize(32, 26, false);
    this.body.setOffset(ox - 16, oy - 26);
    this.speed = 62;
    this.play('walker-move');
    scene.groups.enemies.add(this);
    scene.registerReactive(this);
  }

  get isFrozen(): boolean {
    return this.scene?.time.now < this.frozenUntil;
  }

  onElement(element: ElementType): boolean {
    if (!this.alive) return true;
    if (!this.acceptedElements.includes(element)) return false;

    if (element === 'ice') {
      this.frozenUntil = this.scene.time.now + 3000;
      this.body.setVelocityX(0);
      this.anims.pause();
      this.setTint(0x9fe6ff);
      audio.playSfx('ability-freeze-ray');
      return true;
    }

    (this.scene as GameScene).strikeEnemy(this, 2, this.x);
    return true;
  }

  protected tick(time: number): void {
    if (time < this.frozenUntil) {
      this.body.setVelocityX(0);
      return;
    }
    if (this.anims.isPaused) {
      this.clearTint();
      this.anims.resume();
    }
    if (time < this.reelUntil) return;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = (this.scene as GameScene).level;
    if (level && this.body.blocked.down) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir < 0);
  }
}
