import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Collectible Core Crystal (`coin`).
 * Remembers collection across checkpoint respawns (§10.3: no grind).
 */
export class Coin extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;
  private readonly pickupKey: string;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.coin);
    this.pickupKey = `coin:${Math.round(x)},${Math.round(y)}`;
    if (gameState.collectedKeys.has(this.pickupKey)) {
      this.collected = true;
      return;
    }

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(18, 18);
    this.body.setOffset(3, 3);

    scene.groups.coins.add(this);

    if (!save.settings.reducedMotion) {
      scene.tweens.add({
        targets: this,
        y: y - 4,
        duration: 700,
        delay: Math.random() * 400,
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
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 18,
      alpha: 0,
      scale: 1.7,
      duration: 200,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
