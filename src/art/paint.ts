/**
 * HD canvas painting toolkit (`src/art/paint.ts`).
 *
 * Small, dependency-free helpers shared by every procedural painter. Nothing here
 * imports Phaser, so artwork can be rendered in any 2D canvas (game, tests, tools).
 */

export type Ctx = CanvasRenderingContext2D;
export type Pt = readonly [number, number];
/** Light / mid / dark ramp used to shade volumes. */
export type Ramp = readonly [string, string, string];

export function createCanvas(w: number, h: number, software = false): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: software })! };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, t));
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

export function rgba(hex: string, a: number): string {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}

export function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function poly(ctx: Ctx, pts: readonly Pt[], fill: string | CanvasGradient): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Closed smooth shape through the midpoints of `pts` (organic silhouettes, cloth, hair). */
export function blob(ctx: Ctx, pts: readonly Pt[], fill: string | CanvasGradient): void {
  const n = pts.length;
  const mid = (i: number): Pt => {
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const m0 = mid(0);
  ctx.beginPath();
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 1; i <= n; i++) {
    const p = pts[i % n];
    const m = mid(i);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function disc(ctx: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function oval(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  fill: string | CanvasGradient,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function line(ctx: Ctx, pts: readonly Pt[], color: string, width: number): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

export function linear(ctx: Ctx, a: Pt, b: Pt, stops: readonly string[]): CanvasGradient {
  const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
  stops.forEach((s, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), s));
  return g;
}

let glowSink: Ctx | null = null;

/** Redirect `glow()` into a separate additive layer while `fn` runs (keeps contours crisp). */
export function withGlowLayer(layer: Ctx, fn: () => void): void {
  const prev = glowSink;
  glowSink = layer;
  try {
    fn();
  } finally {
    glowSink = prev;
  }
}

/** Additive radial glow. */
export function glow(source: Ctx, x: number, y: number, r: number, color: string, alpha = 0.8): void {
  let ctx = source;
  if (glowSink) {
    ctx = glowSink;
    ctx.setTransform(source.getTransform());
  }
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.35, rgba(color, alpha * 0.4));
  g.addColorStop(1, rgba(color, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  disc(ctx, x, y, r, g);
  ctx.restore();
}

/** Tapered, shaded limb from `a` (radius ra) to `b` (radius rb), lit from the upper front. */
export function limb(ctx: Ctx, a: Pt, b: Pt, ra: number, rb: number, ramp: Ramp): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  // Point the lit normal towards the upper right.
  if (nx * 0.8 - ny * 0.6 < 0) {
    nx = -nx;
    ny = -ny;
  }
  const r = Math.max(ra, rb);
  const g = ctx.createLinearGradient(a[0] + nx * r, a[1] + ny * r, a[0] - nx * r, a[1] - ny * r);
  g.addColorStop(0, ramp[0]);
  g.addColorStop(0.42, ramp[1]);
  g.addColorStop(1, ramp[2]);
  const ang = Math.atan2(dy, dx);
  ctx.beginPath();
  ctx.arc(a[0], a[1], ra, ang + Math.PI / 2, ang - Math.PI / 2);
  ctx.arc(b[0], b[1], rb, ang - Math.PI / 2, ang + Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
}

/** Faceted crystal / ice shard pointing along `ang` (radians, 0 = right). */
export function shard(
  ctx: Ctx,
  x: number,
  y: number,
  len: number,
  w: number,
  ang: number,
  ramp: Ramp,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  poly(ctx, [[0, -w * 0.6], [len * 0.72, -w], [len, 0], [0, 0]], ramp[0]);
  poly(ctx, [[0, w * 0.6], [len * 0.72, w], [len, 0], [0, 0]], ramp[2]);
  poly(ctx, [[0, -w * 0.25], [len * 0.7, -w * 0.4], [len, 0], [len * 0.66, w * 0.3], [0, w * 0.2]], ramp[1]);
  ctx.restore();
}

interface Scratch {
  figure: { canvas: HTMLCanvasElement; ctx: Ctx };
  light: { canvas: HTMLCanvasElement; ctx: Ctx };
  tint: { canvas: HTMLCanvasElement; ctx: Ctx };
}
let scratch: Scratch | null = null;

/** Shared scratch layers: reusing them keeps painting hundreds of frames cheap. */
function scratchLayers(w: number, h: number): Scratch {
  if (!scratch || scratch.figure.canvas.width < w || scratch.figure.canvas.height < h) {
    scratch = {
      figure: createCanvas(w, h, true),
      light: createCanvas(w, h, true),
      tint: createCanvas(w, h, true),
    };
  }
  for (const l of [scratch.figure, scratch.light, scratch.tint]) {
    l.ctx.setTransform(1, 0, 0, 1, 0, 0);
    l.ctx.globalCompositeOperation = 'source-over';
    l.ctx.clearRect(0, 0, l.canvas.width, l.canvas.height);
  }
  return scratch;
}

export interface FigureFinish {
  outline: string;
  outlineWidth: number;
  rim: string;
  rimWidth: number;
  rimAlpha?: number;
  glowAlpha?: number;
}

/**
 * Paint and composite a character: dark contour, body, a coloured rim light on the side
 * facing away from the key light, then every elemental glow as an additive layer.
 * `paint` draws in local units with its origin at (x, y) on the target.
 */
export function compositeFigure(
  target: Ctx,
  x: number,
  y: number,
  scale: number,
  box: { left: number; top: number; right: number; bottom: number },
  finish: FigureFinish,
  paint: (ctx: Ctx) => void,
): void {
  const w = Math.ceil((box.left + box.right) * scale);
  const h = Math.ceil((box.top + box.bottom) * scale);
  const { figure, light, tint } = scratchLayers(w, h);
  const ox = x - box.left * scale;
  const oy = y - box.top * scale;
  const blit = (src: HTMLCanvasElement, dx: number, dy: number) =>
    target.drawImage(src, 0, 0, w, h, dx, dy, w, h);

  figure.ctx.save();
  figure.ctx.translate(box.left * scale, box.top * scale);
  figure.ctx.scale(scale, scale);
  withGlowLayer(light.ctx, () => paint(figure.ctx));
  figure.ctx.restore();

  const silhouette = (color: string) => {
    tint.ctx.globalCompositeOperation = 'source-over';
    tint.ctx.clearRect(0, 0, w, h);
    tint.ctx.drawImage(figure.canvas, 0, 0);
    tint.ctx.globalCompositeOperation = 'source-in';
    tint.ctx.fillStyle = color;
    tint.ctx.fillRect(0, 0, w, h);
  };

  silhouette(finish.outline);
  const o = finish.outlineWidth * scale;
  const d = o * 0.72;
  for (const [dx, dy] of [[o, 0], [-o, 0], [0, o], [0, -o], [d, d], [-d, d], [d, -d], [-d, -d]]) {
    blit(tint.canvas, ox + dx, oy + dy);
  }
  blit(figure.canvas, ox, oy);

  silhouette(finish.rim);
  tint.ctx.globalCompositeOperation = 'destination-out';
  tint.ctx.drawImage(figure.canvas, finish.rimWidth * scale, finish.rimWidth * scale * 0.5);
  target.save();
  target.globalCompositeOperation = 'lighter';
  target.globalAlpha = finish.rimAlpha ?? 0.6;
  blit(tint.canvas, ox, oy);
  target.globalAlpha = finish.glowAlpha ?? 0.8;
  blit(light.canvas, ox, oy);
  target.restore();
}
