import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { audio } from '@/views/audio/AudioView';
import type { GameScene } from '@/scenes/GameScene';

/** What an enemy did with an incoming blow. */
export type HitResult = 'killed' | 'hurt' | 'blocked' | 'ignored';

/**
 * Base class for anything the hero can fight.
 *
 * Subclasses implement `tick(time, delta)` and get physics, hit points, hit flashes,
 * knockback, a shadow and a shattering defeat for free.
 *
 * Adding a new enemy is three small steps — see docs/CHALLENGES.md, challenge 2.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  alive = true;
  points = 100;
  hp = 1;
  /** How fast the enemy patrols, px/s. */
  speed = 60;
  /** False for armoured foes: the hero bounces off without hurting them. */
  stompable = true;
  /** Until this time the enemy is reeling and does not act. */
  protected reelUntil = 0;
  private immuneUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame = 0) {
    super(scene, x, y, texture, frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.body.setCollideWorldBounds(false);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.alive) this.tick(time, delta);
  }

  protected abstract tick(time: number, delta: number): void;

  /** Override to parry frontal hits. */
  protected blocks(_fromX: number): boolean {
    return false;
  }

  /** A blade cut, deflected orb or fire blast. */
  hit(damage: number, fromX: number): HitResult {
    const now = this.scene.time.now;
    if (!this.alive || now < this.immuneUntil) return 'ignored';
    this.immuneUntil = now + 140;
    if (this.blocks(fromX)) {
      audio.playSfx('clang');
      return 'blocked';
    }
    this.hp -= damage;
    if (this.hp <= 0) {
      this.kill();
      return 'killed';
    }
    const away = this.x < fromX ? -1 : 1;
    this.reelUntil = now + 320;
    if (this.body.moves && !this.body.immovable) this.body.setVelocity(away * 170, this.body.allowGravity ? -110 : 0);
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      if (this.active && this.alive) this.clearTint();
    });
    return 'hurt';
  }

  /** Defeated: a white flash, then the body breaks into shadow shards. */
  kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);
    this.anims.stop();
    this.setTintFill(0xffffff);

    const gs = this.scene as GameScene;
    gs.fxRing(this.x, this.y, 0xb48cff, 0.15, 1);
    gs.spawnBurst(this.x, this.y, 0x9a6cff, 14, TEX.fxShard);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1.25,
      scaleY: 0.5,
      alpha: 0,
      duration: 150,
      ease: 'Cubic.easeOut',
      onComplete: () => this.destroy(),
    });
  }
}
