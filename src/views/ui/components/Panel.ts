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
 * Crystal-Framed Panel (`src/views/ui/components/Panel.ts` — §5.1 / §5.2).
 * Rounded glass body with soft drop shadow, accent glow edge, inner bevel,
 * optional title ribbon, and crystal corner facets.
 */
export class Panel extends Phaser.GameObjects.Container {
  /** Invisible hit-area rectangle (kept public for interactive panels such as DialogueBox). */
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
    const w = width;
    const h = height;
    const r = Math.min(18, h / 4);

    const g = scene.add.graphics();

    // Soft drop shadow
    g.fillStyle(0x000000, 0.28);
    g.fillRoundedRect(-w / 2 + 4, -h / 2 + 8, w, h, r);
    g.fillStyle(0x000000, 0.18);
    g.fillRoundedRect(-w / 2 - 2, -h / 2 + 2, w + 4, h + 10, r + 2);

    // Accent glow edge
    g.lineStyle(8, accent, 0.1);
    g.strokeRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, r + 2);

    // Glass body: darker base + lighter upper band
    g.fillStyle(0x1a1634, alpha);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.fillStyle(UI_COLORS.panel, alpha * 0.55);
    g.fillRoundedRect(-w / 2, -h / 2, w, Math.min(h * 0.5, 90), { tl: r, tr: r, bl: 0, br: 0 });

    // Subtle top sheen
    g.fillStyle(0xffffff, 0.045);
    g.fillRoundedRect(-w / 2 + 6, -h / 2 + 5, w - 12, Math.min(26, h * 0.18), {
      tl: r - 4,
      tr: r - 4,
      bl: 4,
      br: 4,
    });

    // Borders
    g.lineStyle(2, accent, 0.82);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    g.lineStyle(1, UI_COLORS.panelBorder, 0.5);
    g.strokeRoundedRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, Math.max(4, r - 5));

    this.bg = scene.add.rectangle(0, 0, w, h, UI_COLORS.panel, 0.001);

    this.add([g, this.bg]);

    // Crystal corner facets
    const inset = Math.min(10, r * 0.6);
    const corners: Array<[number, number]> = [
      [-w / 2 + inset, -h / 2 + inset],
      [w / 2 - inset, -h / 2 + inset],
      [-w / 2 + inset, h / 2 - inset],
      [w / 2 - inset, h / 2 - inset],
    ];
    for (const [cx, cy] of corners) {
      const gem = scene.add.rectangle(cx, cy, 7, 7, accent, 0.95).setAngle(45);
      const gemCore = scene.add.rectangle(cx, cy, 3, 3, 0xffffff, 0.8).setAngle(45);
      this.add([gem, gemCore]);
    }

    if (options.title) {
      const header = scene.add
        .text(0, -h / 2 + 20, options.title, {
          fontFamily: GAME.DISPLAY_FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: UI_COLORS.goldHex,
          letterSpacing: 1.5,
        })
        .setOrigin(0.5)
        .setShadow(0, 2, '#000000aa', 4);

      const ribbonW = Math.min(w - 40, header.width + 64);
      const ribbon = scene.add.graphics();
      ribbon.fillStyle(0x0d0b1c, 0.55);
      ribbon.fillRoundedRect(-ribbonW / 2, -h / 2 + 8, ribbonW, 24, 12);
      ribbon.lineStyle(1, UI_COLORS.gold, 0.45);
      ribbon.strokeRoundedRect(-ribbonW / 2, -h / 2 + 8, ribbonW, 24, 12);
      ribbon.fillStyle(UI_COLORS.gold, 0.9);
      ribbon.fillCircle(-ribbonW / 2 + 12, -h / 2 + 20, 2.5);
      ribbon.fillCircle(ribbonW / 2 - 12, -h / 2 + 20, 2.5);
      this.add([ribbon, header]);
    }

    this.setScrollFactor(0);
    if (options.depth !== undefined) {
      this.setDepth(options.depth);
    }
    scene.add.existing(this);
  }
}
