import { CREATURES } from '@/art/manifest';
import { creatureOrigin } from '@/content/player';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { Freezable } from '@/entities/enemies/Walker';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import type { GameScene } from '@/scenes/GameScene';
import type { ElementType } from '@/types';
import { audio } from '@/views/audio/AudioView';

/**
 * Fallen Sentinel (`enemy.sentinel`): a shield knight. Its shield turns every frontal cut, so
 * get behind it, or wait for the telegraphed spear thrust: the guard is open while it recovers.
 */
export class Sentinel extends Enemy implements ElementReactive, Freezable {
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['ice', 'fire'];
  private dir = -1;
  private mode: 'patrol' | 'windup' | 'thrust' | 'recover' = 'patrol';
  private modeUntil = 0;
  private frozenUntil = 0;
  private turnAt = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.sentinel, 0);
    this.hp = 3;
    this.points = 300;
    this.speed = 40;
    this.stompable = false;
    this.setOrigin(...creatureOrigin('sentinel'));
    const { ox, oy } = CREATURES.sentinel;
    this.body.setSize(28, 58, false);
    this.body.setOffset(ox - 14, oy - 58);
    this.play('sentinel-move');
    scene.groups.enemies.add(this);
    scene.registerReactive(this);
  }

  get isFrozen(): boolean {
    return this.scene?.time.now < this.frozenUntil;
  }

  protected override blocks(fromX: number): boolean {
    if (this.isFrozen || this.mode === 'recover' || this.mode === 'thrust') return false;
    return Math.sign(fromX - this.x) === this.dir;
  }

  onElement(element: ElementType): boolean {
    if (!this.alive) return true;
    if (!this.acceptedElements.includes(element)) return false;
    if (element === 'ice') {
      this.frozenUntil = this.scene.time.now + 2600;
      this.body.setVelocityX(0);
      this.anims.pause();
      this.setTint(0x9fe6ff);
      audio.playSfx('ability-freeze-ray');
      return true;
    }
    // Forge fire melts straight through the shield
    this.mode = 'recover';
    this.modeUntil = this.scene.time.now + 700;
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
    const gs = this.scene as GameScene;
    if (!gs.player || time < this.reelUntil) return;

    const dx = gs.player.x - this.x;
    const dy = Math.abs(gs.player.y - this.y);
    const sees = Math.abs(dx) < 230 && dy < 80 && !gs.player.dead;

    if (this.mode === 'patrol') {
      if (sees && Math.sign(dx) !== this.dir) {
        // Slow to turn: the opening a nimble hero is looking for
        if (this.turnAt === 0) this.turnAt = time + 480;
        if (time > this.turnAt) this.dir = Math.sign(dx) || 1;
      } else {
        this.turnAt = 0;
      }
      const ahead = this.x + this.dir * (this.body.halfWidth + 6);
      const ledge = this.body.blocked.down && !gs.level.isSolidAt(ahead, this.body.bottom + 4);
      const wall = this.dir < 0 ? this.body.blocked.left : this.body.blocked.right;
      if ((ledge || wall) && !sees) this.dir *= -1;
      this.setVelocityX(ledge ? 0 : this.dir * this.speed * (sees ? 1.5 : 1));
      this.setFlipX(this.dir < 0);
      this.play('sentinel-move', true);
      if (sees && Math.abs(dx) < 92 && Math.sign(dx) === this.dir) {
        this.mode = 'windup';
        this.modeUntil = time + 430;
        this.setVelocityX(0);
        this.setTint(0xff8a9a);
        this.anims.stop();
        this.setFrame(6);
      }
    } else if (this.mode === 'windup') {
      if (time > this.modeUntil) {
        this.mode = 'thrust';
        this.modeUntil = time + 260;
        this.clearTint();
        this.setFrame(7);
        this.setVelocityX(this.dir * 190);
        audio.playSfx('whoosh');
      }
    } else if (this.mode === 'thrust') {
      const tip = (gs.player.x - this.x) * this.dir;
      if (tip > 0 && tip < 66 && dy < 42) gs.damagePlayerFromHazard('hit', this.x);
      if (time > this.modeUntil) {
        this.mode = 'recover';
        this.modeUntil = time + 900;
        this.setVelocityX(0);
      }
    } else if (time > this.modeUntil) {
      this.mode = 'patrol';
    }
  }
}
