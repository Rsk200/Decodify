import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { input } from '@/systems/InputManager';

/**
 * On-screen controls for touch devices (move, jump, primary ability, dash).
 */
export class TouchControls {
  private objects: Phaser.GameObjects.GameObject[] = [];

  constructor(private scene: Phaser.Scene) {
    scene.input.addPointer(3);

    this.makeButton(70, GAME.HEIGHT - 74, 36, '◀', 'left');
    this.makeButton(156, GAME.HEIGHT - 74, 36, '▶', 'right');
    this.makeButton(GAME.WIDTH - 78, GAME.HEIGHT - 84, 44, '⤒', 'jump');
    this.makeButton(GAME.WIDTH - 166, GAME.HEIGHT - 72, 32, '✦', 'primary');
    this.makeButton(GAME.WIDTH - 150, GAME.HEIGHT - 144, 30, '»', 'dash');
  }

  private makeButton(
    x: number,
    y: number,
    radius: number,
    glyph: string,
    action: 'left' | 'right' | 'jump' | 'dash' | 'primary',
  ): void {
    const circle = this.scene.add
      .circle(x, y, radius, 0x5ee7ff, 0.16)
      .setStrokeStyle(2, 0x5ee7ff, 0.45)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: false });

    const label = this.scene.add
      .text(x, y, glyph, {
        fontFamily: GAME.FONT,
        fontSize: `${Math.round(radius * 0.72)}px`,
        color: '#f2efff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    const press = (down: boolean) => {
      input.setTouch(action, down);
      circle.setFillStyle(0x5ee7ff, down ? 0.36 : 0.16);
    };

    circle.on('pointerdown', () => press(true));
    circle.on('pointerup', () => press(false));
    circle.on('pointerout', () => press(false));
    circle.on('pointerupoutside', () => press(false));

    this.objects.push(circle, label);
  }

  destroy(): void {
    input.setTouch('left', false);
    input.setTouch('right', false);
    input.setTouch('jump', false);
    input.setTouch('dash', false);
    input.setTouch('primary', false);
    this.objects.forEach((object) => object.destroy());
    this.objects = [];
  }
}
