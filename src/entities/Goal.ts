import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { addGlow, staticBox } from '@/entities/mechanics/surfaces';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The exit. Its origin is at the bottom so it always stands on the floor of
 * the tile it was placed in.
 */
export class Goal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.goal);
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    staticBox(this, 34, 110, x, this.y);
    addGlow(this, 0x5ee7ff, 2.4, 0.5, DEPTH.items - 1).y -= 60;

    scene.tweens.add({
      targets: this,
      scaleX: 1.02,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
