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
 * Dark glass body in a chamfered bronze frame with corner gems and an optional engraved title.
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
    const c = Math.min(16, h / 4);
    const g = scene.add.graphics();
    const outline = (grow: number): Phaser.Math.Vector2[] => {
      const x = w / 2 + grow;
      const y = h / 2 + grow;
      const k = c + grow * 0.4;
      return [
        [-x + k, -y], [x - k, -y], [x, -y + k], [x, y - k], [x - k, y], [-x + k, y], [-x, y - k], [-x, -y + k],
      ].map(([px, py]) => new Phaser.Math.Vector2(px, py));
    };

    // Soft shadow, then dark glass with a lighter crown
    for (const grow of [14, 9, 5]) g.fillStyle(0x000000, 0.12).fillPoints(outline(grow), true);
    g.fillStyle(0x0c0a1b, alpha).fillPoints(outline(0), true);
    g.fillGradientStyle(accent, accent, accent, accent, 0.13, 0.13, 0, 0);
    g.fillRect(-w / 2 + 2, -h / 2 + c, w - 4, Math.min(h * 0.55, 110));

    // Bronze frame with an accent hairline inside
    g.lineStyle(3, 0x1a1020, 1).strokePoints(outline(1), true);
    g.lineStyle(1.8, 0xc9974a, 0.95).strokePoints(outline(0), true);
    g.lineStyle(1, accent, 0.35).strokePoints(outline(-5), true);

    this.bg = scene.add.rectangle(0, 0, w, h, UI_COLORS.panel, 0.001);
    this.add([g, this.bg]);

    // Corner gems
    const gemG = scene.add.graphics();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const gx = sx * (w / 2 - c / 2);
        const gy = sy * (h / 2 - c / 2);
        const gem = (s: number) =>
          [[0, -s], [s, 0], [0, s], [-s, 0]].map(([px, py]) => new Phaser.Math.Vector2(gx + px, gy + py));
        gemG.fillStyle(0xc9974a, 1).fillPoints(gem(5.5), true);
        gemG.fillStyle(accent, 1).fillPoints(gem(3.6), true);
        gemG.fillStyle(0xffffff, 0.8).fillTriangle(gx, gy - 3.6, gx + 3.6, gy, gx, gy);
      }
    }
    this.add(gemG);

    if (options.title) {
      const header = scene.add
        .text(0, -h / 2 + 21, options.title, {
          fontFamily: GAME.DISPLAY_FONT,
          fontSize: '17px',
          fontStyle: 'bold',
          color: UI_COLORS.goldHex,
          letterSpacing: 2,
        })
        .setOrigin(0.5)
        .setShadow(0, 2, '#000000', 4);
      const rule = scene.add.graphics();
      const half = header.width / 2 + 12;
      const reach = Math.min(w / 2 - 24, half + 90);
      for (const s of [-1, 1]) {
        const l = s < 0 ? 0 : 0.9;
        rule.fillGradientStyle(0xffd36b, 0xffd36b, 0xffd36b, 0xffd36b, l, 0.9 - l, l, 0.9 - l);
        rule.fillRect(s < 0 ? -reach : half, -h / 2 + 20, reach - half, 1.4);
      }
      this.add([rule, header]);
    }

    this.setScrollFactor(0);
    if (options.depth !== undefined) {
      this.setDepth(options.depth);
    }
    scene.add.existing(this);
  }
}
