import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { UI_COLORS } from '@/views/ui/theme';

export interface PanelOptions {
  accent?: number;
  alpha?: number;
  title?: string;
  depth?: number;
}

/**
 * 9-Slice Crystal-Framed Panel (`src/views/ui/components/Panel.ts` — §5.1 / §5.2).
 */
export class Panel extends Phaser.GameObjects.Container {
  readonly bg: Phaser.GameObjects.Rectangle;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    options: PanelOptions = {},
  ) {
    super(scene, x, y);
    const accent = options.accent ?? UI_COLORS.crystalCyan;
    const alpha = options.alpha ?? 0.94;

    this.bg = scene.add
      .rectangle(0, 0, width, height, UI_COLORS.panel, alpha)
      .setStrokeStyle(2, accent, 0.78);

    const inner = scene.add
      .rectangle(0, 0, width - 8, height - 8, 0x000000, 0)
      .setStrokeStyle(1, UI_COLORS.panelBorder, 0.55);

    this.add([this.bg, inner]);

    // Crystal corner facets
    const corners: Array<[number, number]> = [
      [-width / 2, -height / 2],
      [width / 2, -height / 2],
      [-width / 2, height / 2],
      [width / 2, height / 2],
    ];
    for (const [cx, cy] of corners) {
      const gem = scene.add.rectangle(cx, cy, 7, 7, accent, 0.95).setAngle(45);
      this.add(gem);
    }

    if (options.title) {
      const header = scene.add
        .text(0, -height / 2 + 18, options.title, {
          fontFamily: GAME.DISPLAY_FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: UI_COLORS.goldHex,
        })
        .setOrigin(0.5);
      this.add(header);
    }

    this.setScrollFactor(0);
    if (options.depth !== undefined) {
      this.setDepth(options.depth);
    }
    scene.add.existing(this);
  }
}
