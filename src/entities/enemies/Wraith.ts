import Phaser from 'phaser';
import { CREATURES } from '@/art/manifest';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import type { Freezable } from '@/entities/enemies/Walker';
import type { GameScene } from '@/scenes/GameScene';
import type { ElementType } from '@/types';
import { audio } from '@/views/audio/AudioView';

/**
 * Wraith (`enemy.wraith`): drifts on a slow figure-eight, then marks the hero with a
 * 450 ms red flash before swooping through where they stood. Struck mid-swoop it dies at once.
 */
export class Wraith extends Enemy implements ElementReactive, Freezable {
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['ice', 'fire', 'water'];
  private readonly homeX: number;
  private readonly homeY: number;
  private readonly range: number;
  private mode: 'drift' | 'mark' | 'swoop' | 'return' = 'drift';
  private modeUntil = 0;
  private nextSwoopAt = 0;
  private frozenUntil = 0;
  private readonly seed = Math.random() * 6;

  constructor(scene: GameScene, x: number, y: number, range = 250) {
    super(scene, x, y, TEX.wraith, 0);
    this.homeX = x;
    this.homeY = y;
    this.range = range;
    this.hp = 2;
    this.points = 180;
    const { w, h, ox, oy } = CREATURES.wraith;
    this.setOrigin(ox / w, oy / h);
    this.body.setSize(28, 32, false);
    this.body.setOffset(ox - 14, oy - 18);
    this.play('wraith-move');
    scene.groups.enemies.add(this);
    // Joining the group resets body defaults, so configure flight afterwards
    this.body.setAllowGravity(false);
    this.body.checkCollision.none = false;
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
      this.mode = 'return';
      this.body.setVelocity(0, 0);
      this.setTint(0x9fe6ff);
      audio.playSfx('ability-freeze-ray');
      return true;
    }
    (this.scene as GameScene).strikeEnemy(this, element === 'fire' ? 2 : 1, this.x);
    return true;
  }

  override hit(damage: number, fromX: number): ReturnType<Enemy['hit']> {
    return super.hit(this.mode === 'swoop' ? 2 : damage, fromX);
  }

  protected tick(time: number): void {
    const gs = this.scene as GameScene;
    if (time < this.frozenUntil) {
      this.body.setVelocity(0, 0);
      return;
    }
    if (this.tintTopLeft === 0x9fe6ff) this.clearTint();
    if (!gs.player || time < this.reelUntil) return;

    const dx = gs.player.x - this.x;
    const dy = gs.player.y - 14 - this.y;

    if (this.mode === 'drift') {
      const t = time * 0.0011 + this.seed;
      this.body.setVelocity(
        (this.homeX + Math.sin(t) * 46 - this.x) * 2.4,
        (this.homeY + Math.sin(t * 2) * 16 - this.y) * 2.4,
      );
      this.setFlipX(dx < 0);
      const near = Math.abs(gs.player.x - this.homeX) < this.range && Math.hypot(dx, dy) < 290;
      if (near && !gs.player.dead && time > this.nextSwoopAt) {
        this.mode = 'mark';
        this.modeUntil = time + 450;
        this.setTint(0xff6a80);
        gs.fxRing(this.x, this.y, 0xff3f62, 0.9, 0.3, 420);
      }
    } else if (this.mode === 'mark') {
      this.body.setVelocity(-Math.sign(dx) * 26, -16);
      if (time > this.modeUntil) {
        const len = Math.hypot(dx, dy) || 1;
        this.clearTint();
        this.mode = 'swoop';
        this.modeUntil = time + Phaser.Math.Clamp((len + 60) / 0.34, 350, 800);
        this.body.setVelocity((dx / len) * 340, (dy / len) * 340);
        this.setFlipX(dx < 0);
        audio.playSfx('whoosh');
      }
    } else if (this.mode === 'swoop') {
      const wall = this.body.blocked.left || this.body.blocked.right || this.body.blocked.down;
      if (time > this.modeUntil || wall) this.mode = 'return';
    } else {
      const hx = this.homeX - this.x;
      const hy = this.homeY - this.y;
      const len = Math.hypot(hx, hy);
      this.body.setVelocity(hx * 1.6, hy * 1.6);
      this.setFlipX(hx < 0);
      if (len < 26) {
        this.mode = 'drift';
        this.nextSwoopAt = time + 1500;
      }
    }
  }
}
