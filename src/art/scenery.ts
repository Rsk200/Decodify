import { blob, createCanvas, disc, glow, line, linear, mixHex, poly, rgba, shard, type Ctx, type Pt, type Ramp } from './paint';

/**
 * Painted biome scenery + terrain materials (`src/art/scenery.ts`).
 *
 * Scenery is a static sky plus horizontally tileable parallax layers, painted back to front
 * with atmospheric perspective. Terrain is a seamless macro texture with edge trims, so the
 * ground never shows a repeating 32 px tile.
 */
export type Biome = 'forest' | 'cavern' | 'aqueduct' | 'citadel' | 'inferno';
export const BIOMES: readonly Biome[] = ['forest', 'cavern', 'aqueduct', 'citadel', 'inferno'];
export type LayerId = 'sky' | 'far' | 'mid' | 'near' | 'fore';
export const LAYERS: readonly LayerId[] = ['sky', 'far', 'mid', 'near', 'fore'];

/** Logical size of each layer. `sky` is screen-fixed; the others repeat every `w`. */
export const LAYER_SIZE: Record<LayerId, { w: number; h: number; scale: number }> = {
  sky: { w: 960, h: 540, scale: 1.5 },
  far: { w: 1280, h: 540, scale: 1.25 },
  mid: { w: 1440, h: 540, scale: 1.25 },
  near: { w: 1600, h: 540, scale: 1.25 },
  fore: { w: 1600, h: 200, scale: 1 },
};

type Rand = () => number;

function rng(seed: number): Rand {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draw an element so it wraps around the tile seam. */
function wrap(ctx: Ctx, W: number, x: number, reach: number, draw: (x: number) => void): void {
  draw(x);
  if (x - reach < 0) draw(x + W);
  if (x + reach > W) draw(x - W);
}

/** Periodic ridge line built from integer harmonics, so it tiles seamlessly. */
function ridge(W: number, r: Rand, base: number, amp: number, jag: number): (x: number) => number {
  const waves = [1, 2, 3, 5, 8, 13, 21, 34, 55].map((f, i) => ({
    f,
    a: (amp / (i + 1.15)) * (0.5 + r() * 0.8) * (i > 4 ? jag : 1),
    p: r() * Math.PI * 2,
  }));
  return (x) => base - waves.reduce((s, w) => s + Math.sin((x / W) * Math.PI * 2 * w.f + w.p) * w.a, 0);
}

function fillRidge(ctx: Ctx, W: number, H: number, y: (x: number) => number, top: string, bottom: string, from: number): void {
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 2) ctx.lineTo(x, y(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, [0, from], [0, H], [top, bottom]);
  ctx.fill();
}

function haze(ctx: Ctx, W: number, y0: number, y1: number, color: string, alpha: number): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(1, rgba(color, alpha));
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, y1 - y0);
}

function softCloud(ctx: Ctx, r: Rand, x: number, y: number, w: number, h: number, light: string, dark: string, alpha: number): void {
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const px = x + Math.cos(a) * d * w * 0.5;
    const py = y + Math.sin(a) * d * h * 0.5;
    const rad = h * (0.22 + r() * 0.36) * (1.15 - d * 0.6);
    const c = mixHex(dark, light, Math.max(0, Math.min(1, 0.55 - (py - y) / h)));
    const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, rgba(c, alpha));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
}

function starfield(ctx: Ctx, r: Rand, n: number, W: number, H: number): void {
  for (let i = 0; i < n; i++) {
    const y = r() ** 1.5 * H;
    const b = r();
    disc(ctx, r() * W, y, b > 0.95 ? 1.4 : 0.35 + b * 0.5, `rgba(255,255,255,${(0.2 + b * 0.7) * (1 - y / H)})`);
  }
}

function moonDisc(ctx: Ctx, r: Rand, x: number, y: number, rad: number, light: string, shade: string): void {
  glow(ctx, x, y, rad * 6, light, 0.34);
  glow(ctx, x, y, rad * 2.4, light, 0.5);
  disc(ctx, x, y, rad, linear(ctx, [x - rad, y - rad], [x + rad, y + rad], ['#ffffff', light, shade]));
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2;
    const d = r() * rad * 0.9;
    const cr = rad * (0.05 + r() * 0.16);
    disc(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, cr, rgba(shade, 0.34));
    disc(ctx, x + Math.cos(a) * d + cr * 0.2, y + Math.sin(a) * d + cr * 0.2, cr * 0.8, rgba(light, 0.35));
  }
  ctx.restore();
}

function godRays(ctx: Ctx, r: Rand, W: number, H: number, ox: number, oy: number, color: string, n: number, alpha: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(9px)';
  for (let i = 0; i < n; i++) {
    const a = 0.5 + (i / n) * 2.1 + r() * 0.12;
    const spread = 0.02 + r() * 0.055;
    const L = H * 1.7;
    const g = ctx.createRadialGradient(ox, oy, 20, ox, oy, L);
    g.addColorStop(0, rgba(color, alpha * (0.5 + r() * 0.5)));
    g.addColorStop(1, rgba(color, 0));
    poly(ctx, [[ox, oy], [ox + Math.cos(a - spread) * L, oy + Math.sin(a - spread) * L], [ox + Math.cos(a + spread) * L, oy + Math.sin(a + spread) * L]], g);
  }
  ctx.restore();
  void W;
}

/* ------------------------------------------------------------- elements */

function leafCluster(ctx: Ctx, r: Rand, x: number, y: number, rad: number, dark: string, light: string, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * rad;
    const px = x + Math.cos(a) * d * 1.25;
    const py = y + Math.sin(a) * d * 0.8;
    const lit = Math.max(0, Math.min(1, 0.45 - (py - y) / (rad * 1.5) + (px - x) / (rad * 5) + (r() - 0.5) * 0.35));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(r() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, 3 + r() * 4.5, 1.6 + r() * 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = mixHex(dark, light, lit);
    ctx.fill();
    ctx.restore();
  }
}

function ancientTree(ctx: Ctx, r: Rand, x: number, base: number, h: number, w: number, bark: Ramp, leaf: [string, string], dense: number): void {
  const sway = (r() - 0.5) * w * 2;
  const top = base - h;
  ctx.beginPath();
  ctx.moveTo(x - w * 1.7, base + 4);
  ctx.quadraticCurveTo(x - w * 0.6, base - h * 0.1, x - w * 0.5 + sway * 0.3, base - h * 0.5);
  ctx.lineTo(x - w * 0.26 + sway, top);
  ctx.lineTo(x + w * 0.26 + sway, top);
  ctx.quadraticCurveTo(x + w * 0.62 + sway * 0.3, base - h * 0.45, x + w * 0.58, base - h * 0.16);
  ctx.quadraticCurveTo(x + w * 0.8, base - h * 0.05, x + w * 1.8, base + 4);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, [x + w, 0], [x - w, 0], bark);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const o = (i / 5 - 0.5) * w * 0.9;
    line(ctx, [[x + o * 1.5, base], [x + o * 0.9 + sway * 0.3, base - h * 0.45], [x + o * 0.5 + sway, top + h * 0.06]], rgba(i % 2 ? bark[2] : bark[0], 0.4), 1 + w * 0.03);
  }
  const boughs = 6;
  for (let i = 0; i < boughs; i++) {
    const t = 0.42 + (i / boughs) * 0.56;
    const s = i % 2 ? 1 : -1;
    const bx = x + sway * t;
    const by = base - h * t;
    const L = h * (0.18 + r() * 0.16) * (1.25 - t * 0.6);
    const ex = bx + s * L;
    const ey = by - L * (0.35 + r() * 0.35);
    ctx.beginPath();
    ctx.moveTo(bx, by + w * 0.22);
    ctx.quadraticCurveTo(bx + s * L * 0.5, by - L * 0.05, ex, ey);
    ctx.quadraticCurveTo(bx + s * L * 0.45, by - L * 0.18, bx, by - w * 0.16);
    ctx.fillStyle = bark[1];
    ctx.fill();
    leafCluster(ctx, r, ex, ey, L * 0.62, leaf[0], leaf[1], dense);
    leafCluster(ctx, r, bx + s * L * 0.5, ey - L * 0.1, L * 0.44, leaf[0], leaf[1], dense * 0.6);
  }
  leafCluster(ctx, r, x + sway, top, h * 0.2, leaf[0], leaf[1], dense * 1.6);
}

function pineTree(ctx: Ctx, r: Rand, x: number, base: number, h: number, dark: string, light: string, snow?: string): void {
  line(ctx, [[x, base], [x, base - h * 0.96]], mixHex(dark, '#000000', 0.4), h * 0.026);
  const rows = Math.round(h / 8);
  for (let i = rows; i >= 0; i--) {
    const t = i / rows;
    const y = base - h + t * h * 0.9;
    const w = (3 + t * h * 0.24) * (0.82 + r() * 0.34);
    for (const s of [-1, 1]) {
      const droop = h * 0.035 + t * h * 0.035;
      poly(ctx, [[x, y - h * 0.035], [x + s * w * 0.55, y + droop * 0.45], [x + s * w, y + droop], [x + s * w * 0.6, y + droop * 1.05], [x, y + h * 0.028]], mixHex(dark, light, s > 0 ? 0.5 * (1 - t) + r() * 0.2 : r() * 0.16));
      if (snow) poly(ctx, [[x, y - h * 0.035], [x + s * w * 0.55, y + droop * 0.35], [x + s * w * 0.98, y + droop * 0.92], [x + s * w * 0.5, y + droop * 0.62], [x, y - h * 0.008]], rgba(snow, s > 0 ? 0.95 : 0.6));
    }
  }
}

function crystalCluster(ctx: Ctx, r: Rand, x: number, y: number, s: number, ramp: Ramp, glowColor: string): void {
  glow(ctx, x, y - s * 0.5, s * 1.9, glowColor, 0.42);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const k = i % 2 ? (i + 1) / 2 : -i / 2;
    const a = -Math.PI / 2 + k * 0.24 + (r() - 0.5) * 0.1;
    shard(ctx, x + k * s * 0.12, y + 4, s * (1.1 - Math.abs(k) * 0.2) * (0.8 + r() * 0.4), s * 0.1 * (0.8 + r() * 0.5), a, ramp);
  }
}

function rockMass(ctx: Ctx, r: Rand, x: number, base: number, w: number, h: number, ramp: Ramp): void {
  const pts: Pt[] = [[x - w / 2, base]];
  const n = 8;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    pts.push([x - w / 2 + w * t, base - Math.sin(t * Math.PI) ** 0.7 * h * (0.72 + r() * 0.42)]);
  }
  pts.push([x + w / 2, base]);
  poly(ctx, pts, linear(ctx, [x + w * 0.3, base - h], [x - w * 0.3, base], ramp));
  for (let i = 1; i < pts.length - 2; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const foot: Pt = [(a[0] + b[0]) / 2 + (r() - 0.5) * 16, base - h * r() * 0.4];
    poly(ctx, [a, b, foot], rgba(b[1] > a[1] ? ramp[2] : ramp[0], 0.28));
  }
}

function arch(ctx: Ctx, x: number, top: number, w: number, pier: number, base: number, ramp: Ramp, courses: boolean): void {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(x - r - pier, base);
  ctx.lineTo(x - r - pier, top - pier * 0.9);
  ctx.lineTo(x + r + pier, top - pier * 0.9);
  ctx.lineTo(x + r + pier, base);
  ctx.lineTo(x + r, base);
  ctx.lineTo(x + r, top + r);
  ctx.arc(x, top + r, r, 0, Math.PI, true);
  ctx.lineTo(x - r, base);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, [x + r + pier, top], [x - r - pier, base], ramp);
  ctx.fill();
  if (!courses) return;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    line(ctx, [[x + Math.cos(a) * r, top + r + Math.sin(a) * r], [x + Math.cos(a) * (r + pier * 0.6), top + r + Math.sin(a) * (r + pier * 0.6)]], rgba(ramp[2], 0.6), 1.2);
  }
  for (let y = top + r; y < base; y += pier * 0.55) {
    for (const s of [-1, 1]) line(ctx, [[x + s * r, y], [x + s * (r + pier), y]], rgba(ramp[2], 0.5), 1.1);
  }
  line(ctx, [[x - r - pier, top - pier * 0.86], [x + r + pier, top - pier * 0.86]], rgba(ramp[0], 0.9), 2);
}

function waterfall(ctx: Ctx, r: Rand, x: number, y: number, w: number, base: number, light: string, dark: string): void {
  ctx.fillStyle = linear(ctx, [0, y], [0, base], [rgba(light, 0.85), rgba(dark, 0.6), rgba(light, 0.5)]);
  ctx.fillRect(x - w / 2, y, w, base - y);
  for (let i = 0; i < w / 2; i++) {
    const px = x - w / 2 + r() * w;
    const y0 = y + r() * (base - y) * 0.6;
    line(ctx, [[px, y0], [px, y0 + 30 + r() * 90]], `rgba(255,255,255,${0.15 + r() * 0.4})`, 0.6 + r());
  }
  for (let i = 0; i < 12; i++) glow(ctx, x + (r() - 0.5) * w * 2, base - r() * 18, 10 + r() * 16, light, 0.16);
}

function tower(ctx: Ctx, r: Rand, x: number, base: number, w: number, h: number, ramp: Ramp, lit: string, roof: Ramp): void {
  const top = base - h;
  poly(ctx, [[x - w / 2, base], [x - w * 0.42, top], [x + w * 0.42, top], [x + w / 2, base]], linear(ctx, [x + w / 2, 0], [x - w / 2, 0], ramp));
  poly(ctx, [[x - w * 0.56, top + w * 0.16], [x - w * 0.56, top - w * 0.06], [x + w * 0.56, top - w * 0.06], [x + w * 0.56, top + w * 0.16]], ramp[1]);
  const rh = w * (1.7 + r() * 0.9);
  poly(ctx, [[x - w * 0.6, top - w * 0.06], [x, top - rh], [x, top - w * 0.06]], roof[2]);
  poly(ctx, [[x + w * 0.6, top - w * 0.06], [x, top - rh], [x, top - w * 0.06]], roof[0]);
  poly(ctx, [[x - w * 0.12, top - w * 0.06], [x, top - rh], [x + w * 0.3, top - w * 0.06]], roof[1]);
  for (let y = top + w * 0.5; y < base - w * 0.4; y += w * 0.9) {
    if (r() < 0.3) continue;
    const wx = x + (r() - 0.5) * w * 0.25;
    glow(ctx, wx, y + 4, w * 0.5, lit, 0.55);
    ctx.beginPath();
    ctx.moveTo(wx - w * 0.07, y + w * 0.26);
    ctx.lineTo(wx - w * 0.07, y);
    ctx.arc(wx, y, w * 0.07, Math.PI, 0);
    ctx.lineTo(wx + w * 0.07, y + w * 0.26);
    ctx.closePath();
    ctx.fillStyle = lit;
    ctx.fill();
  }
}

function peaks(ctx: Ctx, r: Rand, W: number, base: number, n: number, hMin: number, hMax: number, ramp: Ramp, snow: string | null): void {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5 + (r() - 0.5) * 0.5) / n) * W;
    const h = hMin + r() * (hMax - hMin);
    const w = h * (1.25 + r() * 0.5);
    const seed = Math.floor(r() * 1e6);
    wrap(ctx, W, x, w, (px) => {
      const q = rng(seed);
      const L: Pt[] = [];
      const R: Pt[] = [];
      const M: Pt[] = [];
      const steps = 9;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        L.push([px - (w / 2) * t + (q() - 0.5) * 13 * t, base - h * (1 - t)]);
        R.push([px + (w / 2) * t + (q() - 0.5) * 13 * t, base - h * (1 - t)]);
        M.push([px + (q() - 0.5) * 34 * t, base - h * (1 - t)]);
      }
      poly(ctx, [...L, ...[...M].reverse()], linear(ctx, [0, base - h], [0, base], [ramp[1], ramp[2]]));
      poly(ctx, [...R, ...[...M].reverse()], linear(ctx, [0, base - h], [0, base], [ramp[0], ramp[1]]));
      if (snow) {
        const cut = 5;
        const zig = (side: Pt[], deep: number): Pt[] => {
          const out: Pt[] = [];
          for (let k = 0; k <= 6; k++) {
            const t = k / 6;
            const a = M[cut];
            const b = side[cut];
            out.push([a[0] + (b[0] - a[0]) * t, a[1] + (k % 2 ? deep : -deep * 0.4)]);
          }
          return out.reverse();
        };
        poly(ctx, [...R.slice(0, cut + 1), ...zig(R, 24), ...M.slice(0, cut + 1).reverse()], snow);
        poly(ctx, [...L.slice(0, cut + 1), ...zig(L, 18), ...M.slice(0, cut + 1).reverse()], mixHex(snow, ramp[1], 0.5));
      }
    });
  }
}

/* --------------------------------------------------------------- biomes */

type Painter = (ctx: Ctx, W: number, H: number, r: Rand) => void;

const FOREST: Record<LayerId, Painter> = {
  sky: (c, W, H, r) => {
    c.fillStyle = linear(c, [0, 0], [0, H], ['#071a2b', '#0f3a4c', '#2a7272', '#7fbf9e', '#d8e3a8']);
    c.fillRect(0, 0, W, H);
    starfield(c, r, 260, W, H * 0.6);
    moonDisc(c, r, 742, 118, 44, '#eafff0', '#8fc7b4');
    for (let i = 0; i < 9; i++) softCloud(c, r, r() * W, 70 + r() * 190, 220 + r() * 200, 34 + r() * 34, '#d9fff0', '#1d5560', 0.07);
    godRays(c, r, W, H, 742, 118, '#d9ffe0', 11, 0.16);
  },
  far: (c, W, H, r) => {
    fillRidge(c, W, H, ridge(W, r, 330, 46, 0.5), '#2d6f72', '#67aa93', 260);
    haze(c, W, 320, H, '#a5d8b4', 0.4);
    const y = ridge(W, r, 388, 26, 0.6);
    fillRidge(c, W, H, y, '#1f5a5c', '#4d947f', 350);
    for (let i = 0; i < 80; i++) {
      const x = r() * W;
      wrap(c, W, x, 30, (px) => pineTree(c, rng(i + 5), px, y(x) + 14, 46 + (i % 7) * 9, '#1b5054', '#4a9484'));
    }
    haze(c, W, 380, H, '#9ad1ac', 0.55);
  },
  mid: (c, W, H, r) => {
    for (let i = 0; i < 15; i++) {
      const x = ((i + r() * 0.7) / 15) * W;
      const seed = 100 + i;
      wrap(c, W, x, 170, (px) => ancientTree(c, rng(seed), px, 500, 270 + (i % 4) * 46, 11 + (i % 3) * 4, ['#2f6a5e', '#1b4a47', '#103335'], ['#14433f', '#57a878'], 70));
    }
    haze(c, W, 300, H, '#7cc29a', 0.46);
    const y = ridge(W, r, 486, 12, 0.5);
    fillRidge(c, W, H, y, '#1a4c44', '#0f332f', 460);
    for (let i = 0; i < 170; i++) {
      const x = r() * W;
      wrap(c, W, x, 20, (px) => {
        const q = rng(i);
        for (let k = 0; k < 5; k++) line(c, [[px, y(x) + 5], [px + (k - 2) * 4, y(x) - 5 - q() * 10], [px + (k - 2) * 8, y(x) - 3 - q() * 7]], k > 2 ? '#3a8a68' : '#1f5a4c', 1.3);
      });
    }
  },
  near: (c, W, H, r) => {
    for (const [x, h, w] of [[90, 640, 44], [560, 600, 34], [890, 660, 52], [1290, 610, 38]]) {
      wrap(c, W, x, 280, (px) => ancientTree(c, rng(x), px, 560, h, w, ['#1d4a45', '#0d2a2c', '#061619'], ['#071f20', '#1f5c4c'], 190));
    }
    // Hanging vines and lantern moths
    for (let i = 0; i < 34; i++) {
      const x = r() * W;
      const l = 50 + r() * 150;
      wrap(c, W, x, 40, (px) => {
        const q = rng(i * 3);
        c.beginPath();
        c.moveTo(px, -4);
        c.quadraticCurveTo(px + 18 * (q() - 0.5), l * 0.6, px + 12 * (q() - 0.5), l);
        c.strokeStyle = '#0b2a2a';
        c.lineWidth = 2;
        c.stroke();
        for (let k = 0; k < l / 9; k++) leafCluster(c, q, px + (q() - 0.5) * 8, k * 9, 4, '#0b2a2a', '#2b705a', 2);
      });
    }
    leafBand(c, W, r, '#061a1c', '#1c5347');
  },
  fore: (c, W, H, r) => grassFore(c, W, H, r, '#03100f', '#0c2a26'),
};

function leafBand(c: Ctx, W: number, r: Rand, dark: string, light: string): void {
  for (let i = 0; i < 42; i++) {
    const x = r() * W;
    const s = i + 900;
    const y = -6 + r() * 26;
    wrap(c, W, x, 70, (px) => leafCluster(c, rng(s), px, y, 36, dark, light, 46));
  }
}

function grassFore(c: Ctx, W: number, H: number, r: Rand, dark: string, light: string): void {
  c.filter = 'blur(1.6px)';
  for (let i = 0; i < 46; i++) {
    const x = r() * W;
    const h = 40 + r() * 80;
    wrap(c, W, x, 70, (px) => {
      const q = rng(i * 11);
      for (let k = 0; k < 9; k++) {
        const t = (k - 4) / 4;
        const ex = px + t * h * 0.55;
        const ey = H - h * (1 - Math.abs(t) * 0.45) * (0.7 + q() * 0.4);
        c.beginPath();
        c.moveTo(px + t * 8 - 3, H + 4);
        c.quadraticCurveTo(px + t * h * 0.15, (H + ey) / 2, ex, ey);
        c.quadraticCurveTo(px + t * h * 0.2 + 4, (H + ey) / 2, px + t * 8 + 4, H + 4);
        c.fillStyle = k % 3 ? dark : light;
        c.fill();
      }
    });
  }
  c.filter = 'none';
}

const CAVERN: Record<LayerId, Painter> = {
  sky: (c, W, H, r) => {
    c.fillStyle = linear(c, [0, 0], [0, H], ['#05040f', '#120e30', '#2c2268', '#473a94', '#241b54']);
    c.fillRect(0, 0, W, H);
    glow(c, 540, 300, 420, '#4a6cff', 0.4);
    glow(c, 560, 320, 190, '#6fe6ff', 0.42);
    for (let i = 0; i < 10; i++) softCloud(c, r, r() * W, 220 + r() * 220, 300, 70, '#8f9cff', '#1a1446', 0.07);
    starfield(c, r, 140, W, H);
    godRays(c, r, W, H, 560, -60, '#9fd8ff', 9, 0.15);
  },
  far: (c, W, H, r) => {
    fillRidge(c, W, H, ridge(W, r, 400, 50, 1), '#3a3180', '#1c1650', 330);
    for (let i = 0; i < 40; i++) {
      const x = r() * W;
      const l = 60 + r() * 190;
      const w = 12 + r() * 26;
      wrap(c, W, x, 60, (px) => poly(c, [[px - w, 0], [px - w * 0.35, l * 0.5], [px, l], [px + w * 0.4, l * 0.45], [px + w, 0]], linear(c, [px + w, 0], [px - w, l], ['#4d43a0', '#2b2368', '#1a1446'])));
    }
    for (let i = 0; i < 7; i++) {
      const x = ((i + r() * 0.6) / 7) * W;
      wrap(c, W, x, 110, (px) => crystalCluster(c, rng(i + 40), px, 440, 88, ['#b6c4ff', '#5d6ce0', '#2c2f86'], '#6f8cff'));
    }
    haze(c, W, 300, H, '#5a55c4', 0.5);
  },
  mid: (c, W, H, r) => {
    for (let i = 0; i < 9; i++) {
      const x = ((i + r() * 0.5) / 9) * W;
      const s = 77 + i;
      wrap(c, W, x, 190, (px) => rockMass(c, rng(s), px, H, 250 + (i % 3) * 60, 120 + (i % 4) * 34, ['#4f4792', '#2a2358', '#120e2c']));
    }
    for (const [x, y, s, hue] of [[130, 440, 105, 0], [470, 452, 78, 1], [760, 428, 130, 0], [1080, 448, 88, 1], [1330, 440, 108, 0]]) {
      wrap(c, W, x, 190, (px) =>
        crystalCluster(c, rng(x), px, y, s, hue ? ['#f6e6ff', '#b57cf6', '#5a2bab'] : ['#f2feff', '#58d4f4', '#1a66ac'], hue ? '#b48cff' : '#5ee7ff'),
      );
    }
    for (let i = 0; i < 30; i++) {
      const x = r() * W;
      const l = 40 + r() * 130;
      const w = 10 + r() * 20;
      wrap(c, W, x, 60, (px) => {
        poly(c, [[px - w, 0], [px - w * 0.3, l * 0.5], [px, l], [px + w * 0.4, l * 0.45], [px + w, 0]], linear(c, [px + w, 0], [px - w, l], ['#473e8a', '#231c50', '#0f0b28']));
        line(c, [[px + w * 0.7, 0], [px + w * 0.25, l * 0.45], [px, l]], 'rgba(150,160,255,0.35)', 1.3);
      });
    }
    haze(c, W, 420, H, '#3f3a9c', 0.35);
  },
  near: (c, W, H, r) => {
    for (const [x, w] of [[180, 74], [780, 60], [1260, 88]]) {
      wrap(c, W, x, 200, (px) => {
        const q = rng(x);
        const L: Pt[] = [];
        const R: Pt[] = [];
        for (let k = 0; k <= 14; k++) {
          const t = k / 14;
          const bulge = w * (0.5 + 1.3 * Math.abs(t - 0.5) ** 1.8 * 2.4);
          L.push([px - bulge + (q() - 0.5) * 14, t * H]);
          R.push([px + bulge + (q() - 0.5) * 14, t * H]);
        }
        poly(c, [...L, ...R.reverse()], linear(c, [px + w, 0], [px - w, 0], ['#2b2459', '#130f2e', '#070512']));
        for (let k = 0; k < 8; k++) line(c, [[px - w * 0.3 + q() * w * 0.7, q() * H], [px - w * 0.3 + q() * w * 0.7, q() * H]], 'rgba(90,90,190,0.14)', 2);
      });
      wrap(c, W, x, 200, (px) => crystalCluster(c, rng(x + 1), px + w * 0.9, H + 2, 60, ['#d9fbff', '#3fb4dc', '#164f86'], '#5ee7ff'));
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * W;
      const l = 30 + r() * 80;
      const w = 12 + r() * 22;
      wrap(c, W, x, 60, (px) => poly(c, [[px - w, -2], [px, l], [px + w, -2]], '#0a0819'));
    }
  },
  fore: (c, W, H, r) => {
    c.filter = 'blur(1.8px)';
    for (let i = 0; i < 26; i++) {
      const x = r() * W;
      const s = 30 + r() * 62;
      wrap(c, W, x, 90, (px) => {
        for (let k = -2; k <= 2; k++) shard(c, px + k * 9, H + 6, s * (1.2 - Math.abs(k) * 0.24), 7, -Math.PI / 2 + k * 0.24, ['#1d1a45', '#110e2c', '#070515']);
      });
    }
    c.filter = 'none';
  },
};

const AQUEDUCT: Record<LayerId, Painter> = {
  sky: (c, W, H, r) => {
    c.fillStyle = linear(c, [0, 0], [0, H], ['#061a36', '#0d3f69', '#1f7fa6', '#6cc7d0', '#cdeeda']);
    c.fillRect(0, 0, W, H);
    glow(c, 300, 130, 380, '#bdf3ff', 0.45);
    for (let i = 0; i < 12; i++) softCloud(c, r, r() * W, 90 + r() * 240, 260 + r() * 200, 50 + r() * 40, '#effcff', '#1f6d92', 0.075);
    godRays(c, r, W, H, 300, -40, '#dffbff', 13, 0.22);
  },
  far: (c, W, H, r) => {
    fillRidge(c, W, H, ridge(W, r, 360, 30, 0.6), '#4ba0b8', '#8fd0cf', 310);
    for (let i = 0; i < 8; i++) {
      const x = (i + 0.5) * (W / 8);
      wrap(c, W, x, 110, (px) => {
        arch(c, px, 232, 112, 24, 470, ['#6fb6c6', '#3f859f', '#286a88'], false);
        arch(c, px - 40, 182, 46, 17, 214, ['#6fb6c6', '#3f859f', '#286a88'], false);
        arch(c, px + 40, 182, 46, 17, 214, ['#6fb6c6', '#3f859f', '#286a88'], false);
      });
    }
    for (const x of [240, 720, 1040]) waterfall(c, r, x, 236, 22, 470, '#d9f8ff', '#6cc7dc');
    haze(c, W, 250, H, '#a3e0dc', 0.55);
  },
  mid: (c, W, H, r) => {
    for (const [x, t, w] of [[170, 190, 150], [650, 150, 176], [1150, 206, 140]]) {
      wrap(c, W, x, 260, (px) => {
        arch(c, px, t, w, 42, H, ['#4f94a8', '#23596f', '#0f3149'], true);
        const q = rng(x);
        for (let i = 0; i < 12; i++) leafCluster(c, q, px - w / 2 - 34 + q() * (w + 68), t - 36 + q() * 12, 15, '#123f3f', '#5fb58e', 24);
        for (let i = 0; i < 8; i++) {
          const vx = px - w / 2 + q() * w;
          const l = 20 + q() * 66;
          for (let k = 0; k < l / 6; k++) leafCluster(c, q, vx + Math.sin(k) * 2, t + 2 + k * 6, 3.4, '#123f3f', '#4fa582', 2);
        }
      });
    }
    for (const [x, y, w] of [[400, 210, 58], [900, 180, 74], [1370, 230, 44]]) wrap(c, W, x, 110, (px) => waterfall(c, rng(x), px, y, w, H - 30, '#dffaff', '#3f9fc4'));
    for (const [x, h] of [[470, 190], [980, 150], [1440, 210]]) {
      wrap(c, W, x, 60, (px) => {
        poly(c, [[px - 17, H], [px - 15, H - h], [px + 12, H - h - 14], [px + 17, H]], linear(c, [px + 17, 0], [px - 17, 0], ['#6fb0bd', '#2c657c', '#0f3149']));
        for (let k = -1; k <= 1; k++) line(c, [[px + k * 8, H], [px + k * 7, H - h + 8]], 'rgba(12,40,60,0.5)', 1.6);
      });
    }
    haze(c, W, 330, H, '#5fb9c9', 0.5);
  },
  near: (c, W, H, r) => {
    for (const [x, w] of [[300, 300], [1080, 340]]) {
      wrap(c, W, x, 330, (px) => {
        arch(c, px, 96, w, 60, H + 10, ['#1b4a62', '#0c2a40', '#051625'], true);
        const q = rng(x);
        for (let i = 0; i < 26; i++) leafCluster(c, q, px - w / 2 - 50 + q() * (w + 100), 34 + q() * 14, 20, '#04181c', '#1f6152', 26);
        for (let i = 0; i < 13; i++) {
          const vx = px - w / 2 + q() * w;
          const l = 40 + q() * 110;
          for (let k = 0; k < l / 6; k++) leafCluster(c, q, vx + Math.sin(k * 0.8) * 4, 84 + k * 6, 4.6, '#04181c', '#1a5446', 3);
        }
      });
    }
    haze(c, W, 400, H, '#1a6a8a', 0.32);
    void r;
  },
  fore: (c, W, H, r) => grassFore(c, W, H, r, '#031019', '#0a2c38'),
};

const CITADEL: Record<LayerId, Painter> = {
  sky: (c, W, H, r) => {
    c.fillStyle = linear(c, [0, 0], [0, H], ['#040b22', '#0c2350', '#24548f', '#7fb4dc', '#dceefa']);
    c.fillRect(0, 0, W, H);
    starfield(c, r, 420, W, H * 0.7);
    moonDisc(c, r, 210, 112, 40, '#f4fbff', '#9dbfe0');
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.filter = 'blur(5px)';
    for (const [col, y, a, f] of [['#4dffb8', 150, 0.15, 2.2], ['#46d7ff', 112, 0.13, 2.9], ['#a37bff', 82, 0.12, 1.7]] as const) {
      for (let x = -10; x < W + 10; x += 3) {
        const yy = y + Math.sin((x / W) * Math.PI * 2 * f) * 38 + Math.sin((x / W) * 31) * 8;
        const h = 92 + Math.sin(x / 23) * 22 + Math.sin(x / 7.3) * 12;
        const g = c.createLinearGradient(0, yy - h, 0, yy + 12);
        g.addColorStop(0, rgba(col, 0));
        g.addColorStop(0.8, rgba(col, a));
        g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g;
        c.fillRect(x, yy - h, 3.5, h + 12);
      }
    }
    c.restore();
  },
  far: (c, W, H, r) => {
    peaks(c, r, W, 470, 7, 190, 300, ['#8fb6d9', '#5585b4', '#6f9fca'], '#f4faff');
    haze(c, W, 260, H, '#cfe6f6', 0.6);
    peaks(c, r, W, 520, 9, 110, 170, ['#6f9cc6', '#3d6a9c', '#5a8aba'], '#e6f3fc');
    haze(c, W, 380, H, '#c3def2', 0.6);
  },
  mid: (c, W, H, r) => {
    const wall: Ramp = ['#a5cdea', '#4d7fae', '#26497a'];
    const roof: Ramp = ['#d9f3ff', '#7fb9e2', '#2f5f98'];
    for (const x of [320, 1060]) {
      wrap(c, W, x, 300, (px) => {
        const q = rng(x);
        for (const [dx, w, h] of [[-170, 34, 170], [150, 36, 190], [-112, 44, 236], [98, 46, 250], [-52, 52, 290], [46, 48, 270], [0, 66, 350]]) tower(c, q, px + dx, 500, w, h, wall, '#ffe6a3', roof);
        poly(c, [[px - 200, 500], [px - 196, 430], [px + 184, 430], [px + 190, 500]], linear(c, [0, 430], [0, 500], [wall[1], wall[2]]));
        for (let i = 0; i < 16; i++) poly(c, [[px - 196 + i * 24, 431], [px - 196 + i * 24, 420], [px - 182 + i * 24, 420], [px - 182 + i * 24, 431]], wall[1]);
        arch(c, px, 448, 34, 8, 500, roof, false);
        glow(c, px, 480, 42, '#ffe6a3', 0.5);
      });
    }
    haze(c, W, 330, H, '#b5d6ee', 0.5);
    const y = ridge(W, r, 486, 16, 0.2);
    fillRidge(c, W, H, y, '#e6f3fc', '#7ba5cc', 460);
    for (let i = 0; i < 42; i++) {
      const x = r() * W;
      wrap(c, W, x, 40, (px) => pineTree(c, rng(i + 9), px, y(x) + 7, 48 + (i % 6) * 12, '#1f4a72', '#4f87b4', '#f4faff'));
    }
  },
  near: (c, W, H, r) => {
    for (let i = 0; i < 13; i++) {
      const x = ((i + r() * 0.7) / 13) * W;
      wrap(c, W, x, 120, (px) => pineTree(c, rng(i + 60), px, H + 14, 210 + (i % 5) * 46, '#0d2848', '#2c5a8a', '#b9d6ee'));
    }
    for (let i = 0; i < 34; i++) {
      const x = r() * W;
      const l = 16 + r() * 62;
      wrap(c, W, x, 20, (px) => poly(c, [[px - 6, -2], [px, l], [px + 6, -2]], linear(c, [px + 6, 0], [px - 6, 0], ['#cfeaff', '#4f86b8'])));
    }
    const y = ridge(W, r, 516, 10, 0.2);
    fillRidge(c, W, H, y, '#86afd4', '#2c5a8a', 500);
  },
  fore: (c, W, H, r) => {
    c.filter = 'blur(1.6px)';
    const y = ridge(W, r, H - 26, 12, 0.1);
    for (let i = 0; i < 22; i++) {
      const x = r() * W;
      wrap(c, W, x, 70, (px) => {
        for (let k = -2; k <= 2; k++) shard(c, px + k * 8, H + 4, 34 + r() * 46, 5, -Math.PI / 2 + k * 0.2, ['#7fb0da', '#2c5a8a', '#12305a']);
      });
    }
    fillRidge(c, W, H, y, '#5d8dba', '#1a3d68', H - 40);
    c.filter = 'none';
  },
};

const INFERNO: Record<LayerId, Painter> = {
  sky: (c, W, H, r) => {
    c.fillStyle = linear(c, [0, 0], [0, H], ['#0a0410', '#2b0a1c', '#7a1a1e', '#e0521f', '#ffb04a']);
    c.fillRect(0, 0, W, H);
    glow(c, 600, 330, 430, '#ff6a1f', 0.55);
    disc(c, 600, 300, 74, linear(c, [600, 226], [600, 374], ['#ffe6a0', '#ff8a3a', '#d8301f']));
    for (let i = 0; i < 24; i++) softCloud(c, r, r() * W, 30 + r() * 250, 260 + r() * 260, 50 + r() * 50, '#c2432a', '#17070f', 0.11);
    for (let i = 0; i < 90; i++) disc(c, r() * W, r() * H, 0.5 + r() * 1.1, `rgba(255,${150 + Math.floor(r() * 90)},80,${0.25 + r() * 0.5})`);
  },
  far: (c, W, H, r) => {
    for (const [x, h, w] of [[260, 280, 430], [900, 230, 400]]) {
      wrap(c, W, x, 300, (px) => {
        const q = rng(x);
        const top = 500 - h;
        glow(c, px, top, 130, '#ff7a1f', 0.7);
        for (let i = 0; i < 5; i++) softCloud(c, q, px + i * 15, top - 24 - i * 28, 90 + i * 34, 48, '#a8382a', '#1d0a12', 0.12);
        poly(c, [[px - w / 2, 520], [px - 92, 500 - h * 0.45], [px - 34, top], [px - 12, top + 10], [px + 10, top + 4], [px + 32, top - 2], [px + 96, 500 - h * 0.42], [px + w / 2, 520]], linear(c, [px + w / 2, top], [px - w / 2, 520], ['#8a2f2a', '#4a161f', '#2b0c17']));
        for (const [a, b, d, e] of [[-8, -24, -8, -46], [14, 34, 22, 66], [2, 8, -6, 14]]) {
          const pts: Pt[] = [[px + a, top + 6], [px + b, top + h * 0.3], [px + d, top + h * 0.58], [px + e, 520]];
          line(c, pts, '#e8401a', 7);
          line(c, pts, '#ffb43a', 3.4);
          line(c, pts, '#fff0a8', 1.2);
        }
      });
    }
    fillRidge(c, W, H, ridge(W, r, 440, 30, 1.6), '#5c1a1f', '#8a2a1e', 400);
    haze(c, W, 340, H, '#ff6a2a', 0.42);
  },
  mid: (c, W, H, r) => {
    const wall: Ramp = ['#6a3038', '#34141f', '#16070f'];
    const roof: Ramp = ['#7d3a3c', '#3c1822', '#1b0911'];
    for (const x of [420, 1180]) {
      wrap(c, W, x, 290, (px) => {
        const q = rng(x);
        for (const [dx, w, h] of [[-150, 32, 150], [142, 34, 170], [-98, 42, 230], [92, 44, 220], [-46, 48, 290], [48, 46, 270], [0, 60, 350]]) tower(c, q, px + dx, 520, w, h, wall, '#ff9a3a', roof);
        poly(c, [[px - 190, 530], [px - 180, 440], [px + 172, 440], [px + 184, 530]], linear(c, [0, 440], [0, 530], [wall[1], wall[2]]));
        for (let i = 0; i < 12; i++) poly(c, [[px - 180 + i * 31, 441], [px - 170 + i * 31, 420], [px - 160 + i * 31, 441]], wall[1]);
        for (const lx of [-74, 74]) {
          c.fillStyle = linear(c, [0, 450], [0, 530], ['#fff0a8', '#ff8a2a', '#d8301f']);
          c.fillRect(px + lx - 6, 450, 12, 90);
          glow(c, px + lx, 490, 52, '#ff6a1f', 0.55);
        }
      });
    }
    for (let i = 0; i < 15; i++) {
      const x = r() * W;
      const s = i + 300;
      wrap(c, W, x, 110, (px) => rockMass(c, rng(s), px, H, 130 + (i % 4) * 36, 60 + (i % 5) * 26, ['#7a2c2c', '#3a121c', '#16060d']));
    }
    haze(c, W, 420, H, '#ff5a1f', 0.36);
  },
  near: (c, W, H, r) => {
    for (let i = 0; i < 14; i++) {
      const x = ((i + r() * 0.7) / 14) * W;
      const h = 150 + r() * 240;
      wrap(c, W, x, 120, (px) => {
        const q = rng(i + 70);
        const w = 26 + q() * 34;
        const tip: Pt = [px + (q() - 0.5) * 44, H - h];
        poly(c, [[px - w, H], [px - w * 0.5, H - h * 0.5], tip, [px, H]], '#0d0409');
        poly(c, [[px + w, H], [px + w * 0.44, H - h * 0.46], tip, [px, H]], linear(c, tip, [px, H], ['#4a1a22', '#1f0a12']));
        line(c, [tip, [px + w * 0.44, H - h * 0.46], [px + w, H]], 'rgba(255,110,40,0.5)', 1.4);
      });
    }
    // Hanging chains
    for (const x of [150, 520, 830, 1190, 1480]) {
      const l = 110 + r() * 160;
      for (let k = 0; k < l / 11; k++) {
        c.beginPath();
        c.ellipse(x + Math.sin(k * 0.3) * 2, k * 11, k % 2 ? 2 : 4.6, 7, 0, 0, Math.PI * 2);
        c.strokeStyle = '#1b0911';
        c.lineWidth = 2.6;
        c.stroke();
      }
    }
    haze(c, W, 450, H, '#ff4a1a', 0.3);
  },
  fore: (c, W, H, r) => {
    c.filter = 'blur(1.8px)';
    for (let i = 0; i < 30; i++) {
      const x = r() * W;
      const h = 40 + r() * 92;
      wrap(c, W, x, 60, (px) => poly(c, [[px - 24, H], [px - 8, H - h * 0.6], [px + 2, H - h], [px + 12, H - h * 0.5], [px + 28, H]], '#090207'));
    }
    c.filter = 'none';
  },
};

const PAINTERS: Record<Biome, Record<LayerId, Painter>> = {
  forest: FOREST,
  cavern: CAVERN,
  aqueduct: AQUEDUCT,
  citadel: CITADEL,
  inferno: INFERNO,
};

export function paintLayer(biome: Biome, layer: LayerId): HTMLCanvasElement {
  const { w, h, scale } = LAYER_SIZE[layer];
  const { canvas, ctx } = createCanvas(w * scale, h * scale);
  ctx.scale(scale, scale);
  PAINTERS[biome][layer](ctx, w, h, rng(BIOMES.indexOf(biome) * 97 + LAYERS.indexOf(layer) * 13 + 5));
  return canvas;
}

/* -------------------------------------------------------------- terrain */

/**
 * Terrain atlas in logical px (1 macro tile = 256 = 8 map tiles):
 *   body   (0,0)     256×256  seamless rock
 *   cap    (0,260)   256×48   ground surface; walkable line sits at y = 16 of the strip
 *   side   (260,0)   16×256   left edge (mirrored for the right)
 *   under  (0,312)   256×24   underside trim
 *   plank  (0,340)   96×32    one-way platform: left / middle / right
 */
export const TERRAIN = {
  w: 280,
  h: 376,
  scale: 2.5,
  body: { x: 0, y: 0 },
  cap: { x: 0, y: 260, h: 48, line: 16 },
  side: { x: 260, y: 0, w: 16 },
  under: { x: 0, y: 312, h: 24 },
  plank: { x: 0, y: 340, h: 32, line: 6 },
} as const;

interface Material {
  rock: Ramp;
  seam: string;
  cap: Ramp;
  accent: string;
  masonry: boolean;
}

const MATERIALS: Record<Biome, Material> = {
  forest: { rock: ['#7a5a44', '#4a3429', '#2b1d1a'], seam: '#1c1213', cap: ['#a6e86f', '#3f9c55', '#1a5238'], accent: '#ffe08a', masonry: false },
  cavern: { rock: ['#5f5a9e', '#373066', '#1d1840'], seam: '#110d2a', cap: ['#a4b0ff', '#5560b8', '#2c2c74'], accent: '#5ee7ff', masonry: false },
  aqueduct: { rock: ['#6aa0ac', '#356576', '#1b3d50'], seam: '#0e2636', cap: ['#9fe0a8', '#3f9478', '#1b5450'], accent: '#8ff0ff', masonry: true },
  citadel: { rock: ['#86b0d6', '#46709f', '#274674'], seam: '#152c52', cap: ['#ffffff', '#d3eafa', '#8dbbe0'], accent: '#dff8ff', masonry: true },
  inferno: { rock: ['#6b3f44', '#38202a', '#1c0f17'], seam: '#0c060b', cap: ['#a35a4a', '#5a2b30', '#2b141c'], accent: '#ff8a2f', masonry: false },
};

/** Run `draw` on every wrapped copy so a 256×256 cell tiles in both axes. */
function wrap2(S: number, x: number, y: number, reach: number, draw: (x: number, y: number) => void): void {
  for (const dx of [-S, 0, S]) {
    for (const dy of [-S, 0, S]) {
      const px = x + dx;
      const py = y + dy;
      if (px + reach > 0 && px - reach < S && py + reach > 0 && py - reach < S) draw(px, py);
    }
  }
}

function paintBody(c: Ctx, biome: Biome, m: Material, r: Rand): void {
  const S = 256;
  c.save();
  c.beginPath();
  c.rect(0, 0, S, S);
  c.clip();
  c.fillStyle = m.seam;
  c.fillRect(0, 0, S, S);

  if (m.masonry) {
    const rowH = 32;
    for (let row = 0; row < 8; row++) {
      const off = row % 2 ? 24 : 0;
      for (let i = -1; i < 6; i++) {
        const x = i * 51.2 + off;
        const y = row * rowH;
        const k = ((i + 5) % 5) + row * 5;
        const q = rng(k * 31 + 7);
        const tone = q();
        const w = 51.2;
        const a = mixHex(m.rock[1], m.rock[0], tone * 0.6);
        const b = mixHex(m.rock[2], m.rock[1], tone * 0.7);
        poly(c, [[x + 2, y + 2 + q()], [x + w - 3, y + 1.4], [x + w - 1.4, y + 5], [x + w - 2, y + rowH - 3], [x + 4, y + rowH - 1.6], [x + 1.4, y + rowH - 5]], linear(c, [x + w, y], [x, y + rowH], [a, b]));
        line(c, [[x + 4, y + 3], [x + w - 5, y + 2.6]], rgba(m.rock[0], 0.6), 1.2);
        line(c, [[x + w - 3, y + 5], [x + w - 3.4, y + rowH - 5]], rgba(m.rock[0], 0.3), 1);
        line(c, [[x + 4, y + rowH - 2.6], [x + w - 5, y + rowH - 3]], rgba(m.seam, 0.7), 1.4);
        for (let s = 0; s < 9; s++) disc(c, x + 6 + q() * (w - 12), y + 5 + q() * (rowH - 10), 0.5 + q() * 1.1, rgba(q() > 0.5 ? m.rock[0] : m.seam, 0.35));
        if (q() > 0.62) {
          const cx = x + 10 + q() * 28;
          line(c, [[cx, y + 3], [cx + 4, y + 12], [cx + 1, y + 18], [cx + 6, y + 26]], rgba(m.seam, 0.8), 1.1);
        }
        if (biome === 'aqueduct' && q() > 0.6) {
          for (let g = 0; g < 14; g++) disc(c, x + 5 + q() * 30, y + rowH - 4 - q() * 7, 1 + q() * 2.2, rgba(mixHex(m.cap[2], m.cap[1], q()), 0.75));
        }
      }
    }
  } else {
    // Interlocking boulders: jittered grid of rounded polygons
    const n = 7;
    const cell = S / n;
    for (let gy = 0; gy < n; gy++) {
      for (let gx = 0; gx < n; gx++) {
        const x = (gx + 0.5 + (gy % 2) * 0.5 + (r() - 0.5) * 0.3) * cell;
        const y = (gy + 0.5 + (r() - 0.5) * 0.3) * cell;
        const rad = cell * (0.56 + r() * 0.14);
        const tone = r();
        const seed = Math.floor(r() * 1e6);
        wrap2(S, x, y, cell, (px, py) => {
          const q = rng(seed);
          const pts: Pt[] = [];
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2 + q() * 0.4;
            const d = rad * (0.86 + q() * 0.24);
            pts.push([px + Math.cos(a) * d * 1.12, py + Math.sin(a) * d * 0.86]);
          }
          blob(c, pts, linear(c, [px + rad, py - rad], [px - rad * 0.7, py + rad], [mixHex(m.rock[1], m.rock[0], 0.25 + tone * 0.55), m.rock[1], m.rock[2]]));
          line(c, [[px - rad * 0.3, py - rad * 0.58], [px + rad * 0.35, py - rad * 0.56], [px + rad * 0.7, py - rad * 0.2]], rgba(m.rock[0], 0.4), 1.6);
          line(c, [[px - rad * 0.2 + q() * 6, py - rad * 0.4], [px + (q() - 0.5) * 10, py], [px - rad * 0.2, py + rad * 0.4]], rgba(m.seam, 0.4), 1);
          for (let s = 0; s < 6; s++) disc(c, px + (q() - 0.5) * rad, py + (q() - 0.5) * rad, 0.6 + q(), rgba(q() > 0.5 ? m.rock[0] : m.seam, 0.4));
        });
      }
    }
    for (let i = 0; i < (biome === 'forest' ? 9 : 7); i++) {
      const x = r() * S;
      const y = r() * S;
      const seed = i + 50;
      wrap2(S, x, y, 46, (px, py) => {
        const q = rng(seed);
        if (biome === 'forest') {
          c.beginPath();
          c.moveTo(px, py);
          c.bezierCurveTo(px + 12, py + 8, px - 10, py + 20, px + 8 * (q() - 0.5), py + 38);
          c.strokeStyle = '#8a6a4c';
          c.lineWidth = 1.2 + q() * 1.6;
          c.stroke();
        } else if (biome === 'cavern') {
          for (let k = -1; k <= 1; k++) shard(c, px, py, 11 + q() * 8, 2.2, -1.5 + k * 0.5 + q(), i % 2 ? ['#f6e6ff', '#b57cf6', '#5a2bab'] : ['#f2feff', '#58d4f4', '#1a66ac']);
          glow(c, px, py - 5, 18, i % 2 ? '#b48cff' : '#5ee7ff', 0.4);
        } else {
          const pts: Pt[] = [[px, py], [px + 9, py + 9], [px + 5, py + 19], [px + 16, py + 31]];
          glow(c, px + 8, py + 15, 24, '#ff6a1f', 0.36);
          line(c, pts, '#e8401a', 2.6);
          line(c, pts, '#ffcf5a', 1);
        }
      });
    }
  }
  c.restore();
}

function paintCap(c: Ctx, biome: Biome, m: Material, r: Rand): void {
  const W = 256;
  const L = TERRAIN.cap.line;
  c.save();
  c.beginPath();
  c.rect(0, 0, W, TERRAIN.cap.h);
  c.clip();
  const drip = ridge(W, r, L + 13, biome === 'inferno' ? 1.6 : 3.2, 1.8);
  const edge = (y0: number, top: string | CanvasGradient, k: number) => {
    c.beginPath();
    c.moveTo(0, y0);
    c.lineTo(W, y0);
    for (let x = W; x >= 0; x -= 2) c.lineTo(x, L + (drip(x) - L) * k);
    c.closePath();
    c.fillStyle = top;
    c.fill();
  };
  c.fillStyle = linear(c, [0, L], [0, 46], [rgba('#000000', 0.5), rgba('#000000', 0)]);
  c.fillRect(0, L, W, 30);
  edge(L, m.cap[2], 1.16);
  edge(L, linear(c, [0, L], [0, L + 14], [m.cap[0], m.cap[1], m.cap[2]]), 0.94);

  if (biome === 'forest' || biome === 'aqueduct') {
    const n = biome === 'forest' ? 190 : 110;
    for (let i = 0; i < n; i++) {
      const x = r() * W;
      const h = (biome === 'forest' ? 4 : 2.5) + r() * (biome === 'forest' ? 9 : 5);
      const b = (r() - 0.5) * 8;
      const col = mixHex(m.cap[2], m.cap[0], 0.3 + r() * 0.7);
      wrap(c, W, x, 12, (px) => {
        c.beginPath();
        c.moveTo(px - 1.2, L + 2);
        c.quadraticCurveTo(px, L - h * 0.5, px + b, L - h);
        c.quadraticCurveTo(px + 1.4, L - h * 0.4, px + 1.4, L + 2);
        c.fillStyle = col;
        c.fill();
      });
    }
    for (let i = 0; i < 46; i++) {
      const x = r() * W;
      const l = 5 + r() * 9;
      wrap(c, W, x, 8, (px) => line(c, [[px, L + 7], [px + 1, L + 8 + l]], mixHex(m.cap[2], m.cap[1], 0.5), 1.5));
    }
    if (biome === 'forest') {
      for (let i = 0; i < 8; i++) {
        const x = 12 + i * 31 + r() * 12;
        const col = ['#ffe08a', '#ff9ac0', '#ffffff'][i % 3];
        line(c, [[x, L], [x + 1, L - 8]], '#3f9c55', 1);
        for (let k = 0; k < 5; k++) disc(c, x + 1 + Math.cos(k * 1.26) * 1.9, L - 9 + Math.sin(k * 1.26) * 1.9, 1.3, col);
        disc(c, x + 1, L - 9, 1, '#e08a2f');
      }
    }
  } else if (biome === 'cavern') {
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * 28 + r() * 10;
      const ramp: Ramp = i % 3 ? ['#f2feff', '#58d4f4', '#1a66ac'] : ['#f6e6ff', '#b57cf6', '#5a2bab'];
      glow(c, x, L - 3, 12, ramp[1], 0.5);
      for (let k = -1; k <= 1; k++) shard(c, x + k * 2, L + 2, 8 + r() * 7 - Math.abs(k) * 3, 1.8, -Math.PI / 2 + k * 0.5, ramp);
    }
    line(c, [[0, L + 0.8], [W, L + 0.8]], rgba('#d6dcff', 0.8), 1.4);
  } else if (biome === 'citadel') {
    for (let i = 0; i < 40; i++) {
      const x = r() * W;
      const w = 10 + r() * 16;
      wrap(c, W, x, 20, (px) => blob(c, [[px - w / 2, L + 4], [px - w / 4, L - 2.6], [px + w / 4, L - 2.6], [px + w / 2, L + 4]], r() > 0.5 ? '#ffffff' : '#eaf6ff'));
    }
    for (let i = 0; i < 24; i++) {
      const x = r() * W;
      const l = 6 + r() * 14;
      wrap(c, W, x, 6, (px) => poly(c, [[px - 2.4, L + 10], [px, L + 11 + l], [px + 2.4, L + 10]], linear(c, [px + 2, 0], [px - 2, 0], ['#ffffff', '#8fc4ea'])));
    }
  } else {
    for (let i = 0; i < 26; i++) {
      const x = r() * W;
      const w = 8 + r() * 16;
      wrap(c, W, x, 20, (px) => poly(c, [[px - w / 2, L + 4], [px - w * 0.3, L - 1 - r() * 3], [px + w * 0.35, L - 1.4], [px + w / 2, L + 4]], mixHex(m.cap[1], m.cap[0], r())));
    }
    const s = ridge(W, r, L + 13, 2, 1.5);
    const pts: Pt[] = [];
    for (let x = 0; x <= W; x += 4) pts.push([x, s(x)]);
    for (let x = 0; x < W; x += 32) glow(c, x, L + 12, 22, '#ff6a1f', 0.26);
    line(c, pts, '#e8401a', 2.8);
    line(c, pts, '#ffcf5a', 1.1);
  }
  c.restore();
}

function paintPlank(c: Ctx, biome: Biome, m: Material, r: Rand): void {
  const y = TERRAIN.plank.line;
  c.save();
  c.beginPath();
  c.rect(0, 0, 96, 32);
  c.clip();
  const wood = biome === 'forest';
  const ramp: Ramp = wood ? ['#c99a62', '#7d5130', '#3a2116'] : m.rock;
  poly(c, [[3, y], [93, y], [96, y + 5], [92, y + 13], [72, y + 12], [64, y + 17], [52, y + 13], [40, y + 18], [30, y + 12], [4, y + 13], [0, y + 5]], linear(c, [0, y], [0, y + 18], ramp));
  if (wood) {
    for (const x of [32, 64]) line(c, [[x, y + 1], [x, y + 13]], 'rgba(30,15,8,0.8)', 1.3);
    for (let i = 0; i < 7; i++) line(c, [[4 + i * 13, y + 5 + (i % 3) * 2], [13 + i * 13, y + 5 + (i % 3) * 2]], 'rgba(40,20,10,0.5)', 0.9);
    for (const x of [8, 40, 56, 88]) disc(c, x, y + 5, 1.2, '#2b1a14');
  } else {
    line(c, [[0, y + 8], [34, y + 8], [40, y + 10], [96, y + 8]], rgba(m.accent, 0.8), 1.2);
  }
  // Surface dressing
  if (biome === 'citadel') blob(c, [[-4, y + 3], [4, y - 3], [48, y - 2], [92, y - 3], [100, y + 3], [80, y + 5], [60, y + 3], [34, y + 6], [12, y + 3]], '#ffffff');
  else if (biome === 'forest' || biome === 'aqueduct') {
    line(c, [[2, y + 0.6], [94, y + 0.6]], m.cap[1], 2.6);
    for (let i = 0; i < 46; i++) {
      const x = r() * 96;
      line(c, [[x, y + 1], [x + (r() - 0.5) * 4, y - 1.5 - r() * 4]], mixHex(m.cap[2], m.cap[0], 0.4 + r() * 0.6), 1.3);
    }
  } else line(c, [[3, y + 0.6], [93, y + 0.6]], m.cap[0], 1.8);
  c.restore();
}

export function paintTerrain(biome: Biome): HTMLCanvasElement {
  const T = TERRAIN;
  const { canvas, ctx } = createCanvas(T.w * T.scale, T.h * T.scale);
  ctx.scale(T.scale, T.scale);
  const m = MATERIALS[biome];
  const r = rng(BIOMES.indexOf(biome) * 41 + 3);
  const at = (p: { x: number; y: number }, fn: () => void) => {
    ctx.save();
    ctx.translate(p.x, p.y);
    fn();
    ctx.restore();
  };
  at(T.body, () => paintBody(ctx, biome, m, r));
  at(T.cap, () => paintCap(ctx, biome, m, r));
  at(T.side, () => {
    ctx.beginPath();
    ctx.rect(0, 0, T.side.w, 256);
    ctx.clip();
    ctx.fillStyle = linear(ctx, [0, 0], [16, 0], [rgba(m.seam, 0.95), rgba(m.seam, 0)]);
    ctx.fillRect(0, 0, 16, 256);
    for (let i = 0; i < 24; i++) {
      const y = i * 10.67;
      blob(ctx, [[-3, y], [2 + r() * 3.4, y + 2], [1.6 + r() * 3, y + 8], [-3, y + 11]], mixHex(m.rock[1], m.rock[0], r()));
    }
  });
  at(T.under, () => {
    ctx.beginPath();
    ctx.rect(0, 0, 256, T.under.h);
    ctx.clip();
    ctx.fillStyle = linear(ctx, [0, 0], [0, 14], [rgba(m.seam, 0), rgba(m.seam, 0.9)]);
    ctx.fillRect(0, 0, 256, 14);
    for (let i = 0; i < 24; i++) {
      const x = r() * 256;
      const l = 3 + r() * 9;
      wrap(ctx, 256, x, 10, (px) => poly(ctx, [[px - 6, 12], [px, 13 + l], [px + 6, 12]], m.rock[2]));
    }
  });
  at(T.plank, () => paintPlank(ctx, biome, m, r));
  return canvas;
}
