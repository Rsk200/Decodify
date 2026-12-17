import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';

/**
 * Shared visuals for the large puzzle surfaces (`src/entities/mechanics/surfaces.ts`).
 *
 * The gameplay objects stay simple rectangles; these helpers dress them with animated vector
 * water, lava, ice and crystal that follow the rectangle every frame.
 */
type Host = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image;

/** Run `fn` each frame until the object or its scene goes away. */
export function everyFrame(
  host: Phaser.GameObjects.GameObject,
  fn: (time: number, delta: number) => void,
): void {
  const scene = host.scene;
  const step = (time: number, delta: number) => {
    if (host.active) fn(time, delta);
  };
  const off = () => {
    scene.events.off('update', step);
    scene.events.off('shutdown', off);
  };
  scene.events.on('update', step);
  scene.events.once('shutdown', off);
  host.once('destroy', off);
}

/** Position a static body explicitly: centred on `cx`, resting on `bottom`. */
export function staticBox(
  go: Phaser.Physics.Arcade.Image | Phaser.Physics.Arcade.Sprite,
  w: number,
  h: number,
  cx: number,
  bottom: number,
): void {
  const body = go.body as unknown as Phaser.Physics.Arcade.StaticBody;
  const corner = go.getTopLeft();
  body.setSize(w, h, false);
  body.setOffset(cx - w / 2 - (corner.x ?? 0), bottom - h - (corner.y ?? 0));
}

/** Keep `y` where the puzzle logic wants it but rest the artwork on the floor of its tile. */
export function standOn<T extends Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>(go: T, floorY: number): T {
  go.setOrigin(0.5, 1 - (floorY - go.y) / go.height);
  return go;
}

export function addGlow(host: Host, color: number, scale: number, alpha: number, depth: number): Phaser.GameObjects.Image {
  const img = host.scene.add
    .image(host.x, host.y, TEX.glow)
    .setTint(color)
    .setScale(scale)
    .setAlpha(alpha)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(depth);
  host.once('destroy', () => img.destroy());
  return img;
}

interface LiquidStyle {
  top: number;
  deep: number;
  crest: number;
  topAlpha: number;
  deepAlpha: number;
  amplitude: number;
  speed: number;
}

export const WATER: LiquidStyle = { top: 0x4fd0f0, deep: 0x0b3f78, crest: 0xe4fdff, topAlpha: 0.5, deepAlpha: 0.72, amplitude: 2.4, speed: 0.0022 };
export const LAVA: LiquidStyle = { top: 0xffb03a, deep: 0x9c1a10, crest: 0xfff2b0, topAlpha: 1, deepAlpha: 1, amplitude: 2.2, speed: 0.0013 };

/** A body of liquid with a rolling surface, drifting light bands and bubbles. */
export function dressLiquid(host: Phaser.GameObjects.Rectangle, style: LiquidStyle, depth: number): void {
  host.setFillStyle(0, 0).setStrokeStyle();
  const g = host.scene.add.graphics().setDepth(depth);
  host.once('destroy', () => g.destroy());
  const still = save.settings.reducedMotion;
  const lava = style === LAVA;
  if (lava) addGlowStrip(host, 0xff5a1f, depth - 1);

  everyFrame(host, (now) => {
    const time = still ? 0 : now;
    const w = host.width;
    const left = host.x - w / 2;
    const top = host.y - host.height / 2;
    const bottom = host.y + host.height / 2;
    const wave = (x: number) =>
      (Math.sin(x * 0.045 + time * style.speed) + Math.sin(x * 0.021 - time * style.speed * 1.6) * 0.8) * style.amplitude;
    g.clear();
    g.fillGradientStyle(style.top, style.top, style.deep, style.deep, style.topAlpha, style.topAlpha, style.deepAlpha, style.deepAlpha);
    g.fillRect(left, top + 5, w, bottom - top - 5);
    // Rolling surface band
    const step = 8;
    g.fillStyle(style.top, lava ? 1 : 0.62);
    for (let x = 0; x < w; x += step) {
      const a = wave(left + x);
      const b = wave(left + Math.min(w, x + step));
      g.fillPoints(
        [
          { x: left + x, y: top + 2 + a },
          { x: left + Math.min(w, x + step), y: top + 2 + b },
          { x: left + Math.min(w, x + step), y: top + 6 },
          { x: left + x, y: top + 6 },
        ] as Phaser.Math.Vector2[],
        true,
      );
    }
    g.lineStyle(lava ? 3 : 2, style.crest, 0.95).beginPath();
    for (let x = 0; x <= w; x += step) {
      const px = left + Math.min(w, x);
      if (x === 0) g.moveTo(px, top + 2 + wave(px));
      else g.lineTo(px, top + 2 + wave(px));
    }
    g.strokePath();
    // Drifting inner bands
    const h = bottom - top;
    for (let i = 0; i < Math.ceil(w / 46); i++) {
      const seed = i * 71.3;
      const bx = left + ((seed + time * (0.008 + (i % 3) * 0.004)) % w);
      const by = top + 12 + ((i * 37) % Math.max(10, h - 20));
      const len = Math.min(30, left + w - bx);
      if (lava) g.fillStyle(i % 2 ? 0x5a0f0c : 0xffd35a, i % 2 ? 0.5 : 0.6);
      else g.fillStyle(0xdffaff, 0.16);
      g.fillEllipse(bx + len / 2, by, len, lava ? 5 : 2.5);
    }
    // Bubbles
    for (let i = 0; i < Math.ceil(w / 60); i++) {
      const t = (time * 0.00035 * (1 + (i % 3) * 0.3) + i * 0.37) % 1;
      const bx = left + 10 + ((i * 53.7) % Math.max(12, w - 20));
      g.fillStyle(style.crest, 0.55 * (1 - t)).fillCircle(bx, bottom - t * (h - 4), 1.2 + (i % 3) * 0.7);
    }
  });
}

function addGlowStrip(host: Phaser.GameObjects.Rectangle, color: number, depth: number): void {
  const g = host.scene.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
  host.once('destroy', () => g.destroy());
  everyFrame(host, (time) => {
    const top = host.y - host.height / 2;
    const a = 0.34 + Math.sin(time * 0.002) * 0.06;
    g.clear().fillGradientStyle(color, color, color, color, 0, 0, a, a);
    g.fillRect(host.x - host.width / 2, top - 70, host.width, 74);
  });
}

/** Falling water that hardens into faceted ice while `frozen()` is true. */
export function dressCascade(host: Phaser.GameObjects.Rectangle, frozen: () => boolean): void {
  host.setFillStyle(0, 0).setStrokeStyle();
  const g = host.scene.add.graphics().setDepth(DEPTH.platforms);
  host.once('destroy', () => g.destroy());
  everyFrame(host, (time) => {
    const w = host.width + 10;
    const left = host.x - w / 2;
    const top = host.y - host.height / 2;
    const h = host.height;
    g.clear();
    if (frozen()) {
      g.fillGradientStyle(0xf4fdff, 0xa9dcf6, 0x6fb4e0, 0x4a8cc2, 1);
      g.fillRect(left, top, w, h);
      for (let y = 0; y < h; y += 26) {
        const k = (y / 26) % 2 ? 0.35 : 0.65;
        g.fillStyle(0xffffff, 0.42).fillTriangle(left, top + y, left + w * k, top + y + 13, left, top + y + 26);
        g.fillStyle(0x3a7ab4, 0.35).fillTriangle(left + w, top + y, left + w * k, top + y + 13, left + w, Math.min(top + h, top + y + 26));
      }
      g.lineStyle(2, 0xffffff, 0.95).strokeRect(left, top, w, h);
      return;
    }
    g.fillGradientStyle(0x9feaff, 0x9feaff, 0x2f8fd0, 0x2f8fd0, 0.62, 0.62, 0.5, 0.5);
    g.fillRect(left, top, w, h);
    for (let i = 0; i < 9; i++) {
      const x = left + 3 + ((i * 13.7) % (w - 6));
      const len = 26 + ((i * 17) % 30);
      const y = ((time * (0.24 + (i % 4) * 0.05) + i * 53) % (h + len)) - len;
      const y0 = Math.max(0, y);
      const y1 = Math.min(h, y + len);
      if (y1 > y0) g.fillStyle(0xffffff, 0.5).fillRect(x, top + y0, 1.8, y1 - y0);
    }
    for (let i = 0; i < 6; i++) {
      const t = (time * 0.0016 + i / 6) % 1;
      g.fillStyle(0xe9fdff, 0.6 * (1 - t)).fillCircle(host.x + Math.cos(i * 2.2) * t * 30, top + h - Math.sin(t * Math.PI) * 12, 4 - t * 2);
    }
  });
}

/** Light bridge made of crystal segments. Dormant: a dotted outline. Active: solid, glowing. */
export function dressBridge(host: Phaser.GameObjects.Rectangle, color: number, solid: () => boolean): void {
  host.setFillStyle(0, 0).setStrokeStyle();
  const g = host.scene.add.graphics().setDepth(DEPTH.platforms);
  const glow = addGlow(host, color, 1, 0, DEPTH.platforms - 1).setScale(host.width / 96, 0.6);
  host.once('destroy', () => g.destroy());
  let grown = solid() ? 1 : 0;
  const c = Phaser.Display.Color.IntegerToColor(color);
  const dark = c.clone().darken(45).color;
  const pale = c.clone().lighten(40).color;
  everyFrame(host, (time, delta) => {
    grown = Phaser.Math.Clamp(grown + (solid() ? delta : -delta) / 420, 0, 1);
    const left = host.x - host.width / 2;
    const top = host.y - host.height / 2;
    const n = Math.round(host.width / 24);
    const cell = host.width / n;
    g.clear();
    glow.setAlpha(grown * (0.5 + Math.sin(time * 0.004) * 0.1));
    for (let i = 0; i < n; i++) {
      const x = left + i * cell;
      const on = Phaser.Math.Clamp(grown * n - i, 0, 1);
      g.lineStyle(1.2, color, 0.3 + Math.sin(time * 0.004 + i) * 0.12);
      if (on < 1) g.strokeRect(x + 3, top + 2, cell - 6, 10);
      if (on <= 0) continue;
      const y = top - (1 - on) * 14;
      const pt = (px: number, py: number) => new Phaser.Math.Vector2(x + px, y + py);
      g.fillStyle(dark, on).fillPoints([pt(0, 0), pt(cell, 0), pt(cell - 4, 12), pt(cell / 2, 19 + (i % 2) * 5), pt(4, 12)], true);
      g.fillStyle(color, on).fillPoints([pt(0, 0), pt(cell, 0), pt(cell / 2, 14)], true);
      g.fillStyle(pale, on).fillPoints([pt(0, 0), pt(cell, 0), pt(cell * 0.7, 5), pt(cell * 0.2, 5)], true);
    }
    if (grown > 0.98) g.lineStyle(1.6, 0xffffff, 0.9).lineBetween(left, top, left + host.width, top);
  });
}

/** Bronze portcullis that slides into the ceiling when opened. */
export function dressGate(host: Phaser.GameObjects.Rectangle, accent: number, open: () => boolean): void {
  host.setFillStyle(0, 0).setStrokeStyle();
  const g = host.scene.add.graphics().setDepth(DEPTH.platforms);
  host.once('destroy', () => g.destroy());
  let lift = open() ? 1 : 0;
  everyFrame(host, (_time, delta) => {
    lift = Phaser.Math.Clamp(lift + (open() ? delta : -delta) / 320, 0, 1);
    const left = host.x - host.width / 2;
    const top = host.y - host.height / 2;
    const h = host.height * (1 - lift * 0.86);
    g.clear();
    g.fillStyle(0x241a2c, 0.55 * (1 - lift)).fillRect(left, top, host.width, h);
    for (let i = 0; i < 4; i++) {
      const x = left + 1 + i * 6.3;
      g.fillStyle(0x3d2917, 1).fillRect(x, top, 4.4, h);
      g.fillStyle(0xd9a55c, 1).fillRect(x + 2.4, top, 1.4, h);
      g.fillStyle(0xb9853a, 1).fillTriangle(x, top + h, x + 4.4, top + h, x + 2.2, top + h + 7);
    }
    for (let y = 8; y < h - 4; y += 22) {
      g.fillStyle(0x5c3d1f, 1).fillRect(left - 2, top + y, host.width + 4, 6);
      g.fillStyle(0xffe1a0, 0.9).fillRect(left - 2, top + y, host.width + 4, 1.4);
    }
    g.fillStyle(0x3d2917, 1).fillRect(left - 5, top - 5, host.width + 10, 10);
    g.fillStyle(accent, 1).fillTriangle(host.x - 5, top, host.x, top - 6, host.x + 5, top);
    g.fillStyle(0xffffff, 0.7).fillTriangle(host.x, top - 6, host.x + 5, top, host.x, top);
    g.fillStyle(accent, 1).fillTriangle(host.x - 5, top, host.x, top + 6, host.x + 5, top);
  });
}

/** Thin cooled crust over magma: basalt plates with breathing cracks. */
export function dressCrust(host: Phaser.GameObjects.Rectangle): void {
  host.setFillStyle(0, 0).setStrokeStyle();
  const g = host.scene.add.graphics().setDepth(DEPTH.tiles + 2);
  const cracks = host.scene.add.graphics().setDepth(DEPTH.tiles + 3).setBlendMode(Phaser.BlendModes.ADD);
  host.once('destroy', () => {
    g.destroy();
    cracks.destroy();
  });
  const left = host.x - host.width / 2;
  const top = host.y - host.height / 2;
  const h = host.height + 22;
  g.fillGradientStyle(0xff8a2a, 0xff8a2a, 0x8a1a10, 0x8a1a10, 1).fillRect(left, top + 2, host.width, h - 2);
  const n = Math.round(host.width / 18);
  const cell = host.width / n;
  for (let i = 0; i < n; i++) {
    const x = left + i * cell;
    const j = (i * 7) % 5;
    const p = (a: number, b: number) => new Phaser.Math.Vector2(x + a, top + b);
    g.fillStyle(0x24121a, 1).fillPoints([p(0.8, j * 0.4), p(cell - 0.8, 0), p(cell - 1.6, 11 + j), p(cell * 0.5, 15 - j), p(1.6, 10 + (j % 3))], true);
    g.fillStyle(0x6b3a40, 1).fillPoints([p(0.8, j * 0.4), p(cell - 0.8, 0), p(cell - 4, 3.4), p(4, 3.8)], true);
    g.fillStyle(0x3a1c24, 1).fillEllipse(x + cell * 0.5, top + 25 + j, cell * 0.8, 7);
  }
  everyFrame(host, (time) => {
    const a = 0.16 + Math.sin(time * 0.003) * 0.08;
    cracks.clear().fillGradientStyle(0xff6a1f, 0xff6a1f, 0xff6a1f, 0xff6a1f, 0, 0, a * 2, a * 2);
    cracks.fillRect(left, top - 26, host.width, 34);
  });
}

/** Polished ice sheet with sliding highlights. */
export function dressIceFloor(host: Phaser.GameObjects.Rectangle): void {
  host.setFillStyle(0, 0).setStrokeStyle();
  const g = host.scene.add.graphics().setDepth(DEPTH.oneway + 1);
  host.once('destroy', () => g.destroy());
  const left = host.x - host.width / 2;
  const top = host.y - host.height / 2;
  everyFrame(host, (time) => {
    g.clear();
    g.fillGradientStyle(0xf6feff, 0xc9efff, 0x7fc4ec, 0x5aa4d8, 0.96).fillRect(left, top, host.width, 11);
    g.fillStyle(0xffffff, 1).fillRect(left, top, host.width, 1.8);
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.00012 + i / 3) % 1;
      const x = left + t * (host.width - 26);
      g.fillStyle(0xffffff, 0.75 * Math.sin(t * Math.PI));
      g.fillPoints(
        [{ x: x + 8, y: top + 1 }, { x: x + 24, y: top + 1 }, { x: x + 14, y: top + 10 }, { x, y: top + 10 }] as Phaser.Math.Vector2[],
        true,
      );
    }
    for (let x = 14; x < host.width - 8; x += 31) {
      g.fillStyle(0xd9f4ff, 0.9).fillTriangle(left + x - 3, top + 10, left + x, top + 17 + (x % 7), left + x + 3, top + 10);
    }
  });
}

/** Streaks that show which way wind or water pushes. `power()` scales from 0 (calm) to 1. */
export function dressFlow(host: Phaser.GameObjects.Rectangle, color: number, dirX: number, dirY: number, power: () => number): void {
  host.setFillStyle(0, 0).setStrokeStyle();
  const g = host.scene.add.graphics().setDepth(DEPTH.effects - 1);
  host.once('destroy', () => g.destroy());
  const len = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / len;
  const uy = dirY / len;
  let travel = 0;
  everyFrame(host, (_time, delta) => {
    const p = power();
    travel += delta * (0.05 + p * 0.34);
    g.clear();
    const w = host.width;
    const h = host.height;
    const count = Math.round((w * h) / 1700);
    for (let i = 0; i < count; i++) {
      const along = Math.abs(ux) > 0.5 ? w : h;
      const cross = Math.abs(ux) > 0.5 ? h : w;
      const t = ((travel * (1 + (i % 4) * 0.22) + i * 61.7) % along) / along;
      const s = ((i * 37.3) % cross) - cross / 2;
      const d = (t - 0.5) * along;
      const x = host.x + (Math.abs(ux) > 0.5 ? d * Math.sign(ux) : s);
      const y = host.y + (Math.abs(ux) > 0.5 ? s : d * Math.sign(uy));
      const l = 8 + p * 34;
      g.lineStyle(1 + (i % 3) * 0.6, color, Math.sin(t * Math.PI) * (0.12 + p * 0.6));
      g.lineBetween(x, y, x - ux * l, y - uy * l);
    }
  });
}
