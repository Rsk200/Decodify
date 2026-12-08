import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import type { ElementType } from '@/types';
import { audio } from '@/views/audio/AudioView';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Patrol enemy (`enemy.walker`):
 * Turns at walls & ledges, stompable, AND implements `ElementReactive`:
 *  - Frost's Freeze Ray (`ice`) freezes it solid into a safe stepping block for 3 s!
 *  - Ember's Fire Blast (`fire`) defeats it at range!
 */
export class Walker extends Enemy implements ElementReactive {
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['ice', 'fire'];
  private dir = -1;
  private frozenUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.walker, 0);
    this.body.setSize(24, 26);
    this.body.setOffset(4, 6);
    this.speed = 62;
    this.play('walker-walk');
    scene.groups.enemies.add(this);
    scene.registerReactive(this);
  }

  get isFrozen(): boolean {
    return this.scene.time.now < this.frozenUntil;
  }

  onElement(element: ElementType): boolean {
    if (!this.alive) return true;
    if (!this.acceptedElements.includes(element)) return false;

    if (element === 'ice') {
      this.frozenUntil = this.scene.time.now + 3000;
      this.body.setVelocityX(0);
      this.anims.pause();
      this.setTint(0xbfefff);
      audio.playSfx('ability-freeze-ray');
      return true;
    }

    // Fire Blast defeats walker immediately
    this.kill();
    (this.scene as GameScene).spawnBurst(this.x, this.y, 0xff7a2f, 10);
    return true;
  }

  protected tick(time: number, _delta: number): void {
    if (time < this.frozenUntil) {
      this.body.setVelocityX(0);
      return;
    }
    if (!this.anims.isPlaying) {
      this.clearTint();
      this.anims.resume();
    }

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = (this.scene as GameScene).level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir > 0);
  }
}
