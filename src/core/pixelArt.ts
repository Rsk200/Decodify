import type { CharacterId } from '@/types';
import { seededRandom } from '@/utils/math';

/**
 * Procedural pixel-art painter (`src/core/pixelArt.ts`).
 *
 * Everything is drawn with canvas paths, then `pixelize()` snaps alpha to hard
 * edges and stamps a 1-px dark outline around every opaque shape, which gives
 * vector-drawn shapes a crisp, hand-pixelled look at 32×32.
 */

type Ctx = CanvasRenderingContext2D;

/* ------------------------------------------------------------------ primitives */

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circ(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.closePath();
}

function poly(ctx: Ctx, pts: Array<[number, number]>): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function fill(ctx: Ctx, color: string): void {
  ctx.fillStyle = color;
  ctx.fill();
}

function px(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/**
 * Snap anti-aliased alpha to hard pixels and add a 1-px outline around opaque areas.
 * Operates only inside the given rectangle so sprite-sheet frames don't bleed.
 */
export function pixelize(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  outline = '#0d0a1a',
  threshold = 110,
): void {
  const img = ctx.getImageData(x, y, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3];
    if (a >= threshold) {
      d[i * 4 + 3] = 255;
      solid[i] = 1;
    } else {
      d[i * 4 + 3] = 0;
    }
  }
  if (outline) {
    const o = hexToRgb(outline);
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        const i = yy * w + xx;
        if (solid[i]) continue;
        const n =
          (xx > 0 && solid[i - 1]) ||
          (xx < w - 1 && solid[i + 1]) ||
          (yy > 0 && solid[i - w]) ||
          (yy < h - 1 && solid[i + w]);
        if (n) {
          d[i * 4] = o.r;
          d[i * 4 + 1] = o.g;
          d[i * 4 + 2] = o.b;
          d[i * 4 + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, x, y);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const v = parseInt(hex.replace('#', ''), 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}

/* ------------------------------------------------------------------ Guardians */

export interface GuardianPalette {
  skin: string;
  skinShade: string;
  hair: string;
  hairShade: string;
  tunic: string;
  tunicShade: string;
  cape: string;
  capeShade: string;
  accent: string;
  boots: string;
  eye: string;
}

export const GUARDIAN_PALETTES: Record<CharacterId, GuardianPalette> = {
  arin: {
    skin: '#f2c9a0',
    skinShade: '#d39d7a',
    hair: '#2596be',
    hairShade: '#176a8c',
    tunic: '#3b3470',
    tunicShade: '#28224f',
    cape: '#1f7fa6',
    capeShade: '#145a78',
    accent: '#5ee7ff',
    boots: '#2a1f3d',
    eye: '#14233a',
  },
  aqua: {
    skin: '#ecc5a0',
    skinShade: '#c99a78',
    hair: '#2b7fd9',
    hairShade: '#1b58a0',
    tunic: '#1c5a96',
    tunicShade: '#123d6b',
    cape: '#3fa9ff',
    capeShade: '#2a78c2',
    accent: '#a8ecff',
    boots: '#16304f',
    eye: '#0e2747',
  },
  frost: {
    skin: '#f6dccb',
    skinShade: '#d8b6a2',
    hair: '#e4f6ff',
    hairShade: '#9fcbe6',
    tunic: '#3f6489',
    tunicShade: '#2b4766',
    cape: '#82b7dc',
    capeShade: '#5a8db5',
    accent: '#ffffff',
    boots: '#24364f',
    eye: '#1d3b5c',
  },
  ember: {
    skin: '#d99a72',
    skinShade: '#b37554',
    hair: '#ff7a2f',
    hairShade: '#c9471e',
    tunic: '#6b2027',
    tunicShade: '#4a141a',
    cape: '#d94e28',
    capeShade: '#9e3018',
    accent: '#ffd36b',
    boots: '#2e1418',
    eye: '#3a0f12',
  },
};

interface Pose {
  bob: number;
  legBack: number; // x offset of back leg
  legFront: number;
  liftBack: number;
  liftFront: number;
  arm: number; // front arm swing (x offset)
  armY: number;
  cape: number; // cape flare (positive = flared back)
  eyes: 'open' | 'blink' | 'hurt' | 'focus';
  crouch: number;
}

const POSES: Pose[] = [
  // 0 idle
  { bob: 0, legBack: 0, legFront: 0, liftBack: 0, liftFront: 0, arm: 0, armY: 0, cape: 0, eyes: 'open', crouch: 0 },
  // 1-4 run cycle
  { bob: 0, legBack: -3, legFront: 3, liftBack: 0, liftFront: 1, arm: -2, armY: 0, cape: 2, eyes: 'focus', crouch: 0 },
  { bob: -1, legBack: 0, legFront: 0, liftBack: 2, liftFront: 0, arm: 0, armY: -1, cape: 3, eyes: 'focus', crouch: 0 },
  { bob: 0, legBack: 3, legFront: -3, liftBack: 1, liftFront: 0, arm: 2, armY: 0, cape: 2, eyes: 'focus', crouch: 0 },
  { bob: -1, legBack: 0, legFront: 0, liftBack: 0, liftFront: 2, arm: 0, armY: -1, cape: 3, eyes: 'focus', crouch: 0 },
  // 5 jump
  { bob: -1, legBack: -2, legFront: 2, liftBack: 3, liftFront: 1, arm: 2, armY: -4, cape: 1, eyes: 'focus', crouch: 0 },
  // 6 fall
  { bob: 0, legBack: -3, legFront: 3, liftBack: 1, liftFront: 2, arm: 1, armY: -2, cape: -2, eyes: 'open', crouch: 0 },
  // 7 hurt
  { bob: 0, legBack: -2, legFront: 1, liftBack: 0, liftFront: 1, arm: -3, armY: -3, cape: 4, eyes: 'hurt', crouch: 0 },
  // 8 idle breathe
  { bob: 1, legBack: 0, legFront: 0, liftBack: 0, liftFront: 0, arm: 0, armY: 1, cape: 1, eyes: 'open', crouch: 1 },
  // 9 idle blink
  { bob: 0, legBack: 0, legFront: 0, liftBack: 0, liftFront: 0, arm: 0, armY: 0, cape: 0, eyes: 'blink', crouch: 0 },
];

export const GUARDIAN_FRAME_COUNT = POSES.length;

export function drawGuardianSheet(ctx: Ctx, id: CharacterId, size = 32): void {
  const pal = GUARDIAN_PALETTES[id];
  POSES.forEach((pose, i) => {
    const ox = i * size;
    ctx.save();
    ctx.clearRect(ox, 0, size, size);
    ctx.translate(ox, 0);
    drawGuardian(ctx, id, pal, pose);
    ctx.restore();
    pixelize(ctx, ox, 0, size, size);
  });
}

function drawGuardian(ctx: Ctx, id: CharacterId, p: GuardianPalette, pose: Pose): void {
  const b = pose.bob + pose.crouch;
  const feet = 29;

  // --- Cape (behind everything), flaring backwards (left) ---
  const capeTop = 16 + b;
  poly(ctx, [
    [11, capeTop],
    [16, capeTop],
    [14, 26 + b],
    [7 - pose.cape, 27 + b - Math.max(0, pose.cape)],
    [6 - pose.cape * 0.6, 22 + b],
  ]);
  fill(ctx, p.cape);
  poly(ctx, [
    [11, capeTop + 2],
    [8 - pose.cape * 0.6, 23 + b],
    [7 - pose.cape, 27 + b - Math.max(0, pose.cape)],
    [10, 26 + b],
  ]);
  fill(ctx, p.capeShade);

  // --- Back arm ---
  rr(ctx, 10 - pose.arm * 0.5, 18 + b + pose.armY * 0.5, 4, 6, 2);
  fill(ctx, p.tunicShade);

  // --- Legs & boots ---
  const leg = (x: number, lift: number, shade: boolean) => {
    px(ctx, x, 23 + b, 3, feet - 23 - b - lift - 2, shade ? p.tunicShade : p.tunic);
    rr(ctx, x - 1, feet - 3 - lift, 5, 3, 1);
    fill(ctx, p.boots);
  };
  leg(13 + pose.legBack, pose.liftBack, true);
  leg(17 + pose.legFront, pose.liftFront, false);

  // --- Torso ---
  rr(ctx, 11, 16 + b, 11, 9, 3);
  fill(ctx, p.tunic);
  rr(ctx, 11, 20 + b, 11, 5, 2);
  fill(ctx, p.tunicShade);
  // Belt + buckle
  px(ctx, 11, 21 + b, 11, 1, '#1a1428');
  px(ctx, 16, 20 + b, 2, 3, p.accent);

  // Character chest emblem
  if (id === 'arin') {
    poly(ctx, [
      [17, 16.5 + b],
      [18.8, 18.5 + b],
      [17, 20.5 + b],
      [15.2, 18.5 + b],
    ]);
    fill(ctx, p.accent);
  } else if (id === 'aqua') {
    circ(ctx, 17, 18.5 + b, 1.6);
    fill(ctx, p.accent);
  } else if (id === 'frost') {
    // Fur collar
    ell(ctx, 16.5, 16.5 + b, 6.5, 2.2);
    fill(ctx, '#eef9ff');
    px(ctx, 12, 16 + b, 1, 1, '#c5e3f2');
    px(ctx, 15, 17 + b, 1, 1, '#c5e3f2');
    px(ctx, 19, 16 + b, 1, 1, '#c5e3f2');
  } else {
    circ(ctx, 17, 18.5 + b, 1.7);
    fill(ctx, '#ffb347');
    px(ctx, 16.5, 18 + b, 1, 1, '#fff3c4');
  }

  // --- Head ---
  const hy = 10 + b;
  circ(ctx, 16.5, hy, 6.6);
  fill(ctx, p.hair);
  // Face (offset forward/right)
  ell(ctx, 18.2, hy + 1.3, 4.6, 4.4);
  fill(ctx, p.skin);
  ell(ctx, 16.2, hy + 3, 2.2, 2);
  fill(ctx, p.skinShade);
  ell(ctx, 18.6, hy + 1.1, 4.2, 4);
  fill(ctx, p.skin);

  drawHair(ctx, id, p, hy, pose);

  // --- Eyes ---
  const ey = hy + 1;
  if (pose.eyes === 'blink') {
    px(ctx, 18, ey + 1, 2, 1, p.eye);
    px(ctx, 21, ey + 1, 2, 1, p.eye);
  } else if (pose.eyes === 'hurt') {
    // >< eyes
    px(ctx, 18, ey, 1, 1, p.eye);
    px(ctx, 19, ey + 1, 1, 1, p.eye);
    px(ctx, 18, ey + 2, 1, 1, p.eye);
    px(ctx, 22, ey, 1, 1, p.eye);
    px(ctx, 21, ey + 1, 1, 1, p.eye);
    px(ctx, 22, ey + 2, 1, 1, p.eye);
  } else {
    const h = pose.eyes === 'focus' ? 2 : 3;
    px(ctx, 18, ey + (3 - h), 2, h, p.eye);
    px(ctx, 21, ey + (3 - h), 2, h, p.eye);
    px(ctx, 18, ey + (3 - h), 1, 1, '#ffffff');
    px(ctx, 21, ey + (3 - h), 1, 1, '#ffffff');
  }
  // Blush + mouth
  px(ctx, 17, ey + 3, 1, 1, '#ff8f8f');
  px(ctx, 23, ey + 3, 1, 1, '#ff8f8f');
  if (pose.eyes === 'hurt') px(ctx, 20, ey + 4, 2, 1, '#8a2b3a');

  // --- Front arm + hand ---
  const ax = 20 + pose.arm;
  const ay = 18 + b + pose.armY;
  rr(ctx, ax, ay, 4, 5, 2);
  fill(ctx, p.tunic);
  circ(ctx, ax + 2, ay + 5, 1.6);
  fill(ctx, p.skin);
}

function drawHair(ctx: Ctx, id: CharacterId, p: GuardianPalette, hy: number, pose: Pose): void {
  const flow = pose.cape * 0.6;
  if (id === 'arin') {
    // Explorer hood with pointed tip trailing back + fringe
    poly(ctx, [
      [10, hy - 1],
      [13, hy - 6],
      [19, hy - 7],
      [23, hy - 4],
      [23, hy - 1],
      [19, hy - 3],
      [15, hy - 2],
    ]);
    fill(ctx, p.cape);
    poly(ctx, [
      [11, hy - 4],
      [5 - flow, hy - 3],
      [10, hy + 1],
    ]);
    fill(ctx, p.capeShade);
    // fringe
    poly(ctx, [
      [16, hy - 3],
      [22.5, hy - 3],
      [22, hy - 1],
      [19, hy - 1.5],
      [17, hy],
    ]);
    fill(ctx, p.hair);
    // scarf
    rr(ctx, 12, hy + 5, 9, 2.5, 1);
    fill(ctx, p.accent);
    poly(ctx, [
      [12, hy + 5],
      [7 - flow, hy + 8],
      [8 - flow, hy + 10],
      [13, hy + 7.5],
    ]);
    fill(ctx, '#3fc7e6');
  } else if (id === 'aqua') {
    // Wavy hair with fin-ears and a water droplet crown
    poly(ctx, [
      [10, hy + 3],
      [10, hy - 3],
      [14, hy - 7],
      [20, hy - 7],
      [23.5, hy - 3],
      [22, hy - 1],
      [19, hy - 2.5],
      [16, hy - 1],
      [13, hy + 1],
    ]);
    fill(ctx, p.hair);
    poly(ctx, [
      [11, hy - 1],
      [5 - flow, hy - 6],
      [7 - flow, hy + 1],
      [11, hy + 3],
    ]);
    fill(ctx, p.accent);
    poly(ctx, [
      [11, hy + 1],
      [6 - flow, hy + 1],
      [11, hy + 3],
    ]);
    fill(ctx, '#62b6ff');
    // droplet crown
    poly(ctx, [
      [17, hy - 11],
      [18.6, hy - 8],
      [17, hy - 6.5],
      [15.4, hy - 8],
    ]);
    fill(ctx, p.accent);
    // hair tail
    poly(ctx, [
      [10, hy + 1],
      [6 - flow, hy + 6],
      [10, hy + 5],
    ]);
    fill(ctx, p.hairShade);
  } else if (id === 'frost') {
    // Snowy hair + crystalline ice horns
    poly(ctx, [
      [10, hy + 2],
      [10.5, hy - 4],
      [15, hy - 7],
      [21, hy - 6],
      [23.5, hy - 2],
      [21, hy - 2],
      [18, hy - 3],
      [15, hy - 1],
      [12, hy + 3],
    ]);
    fill(ctx, p.hair);
    poly(ctx, [
      [13, hy - 5],
      [11, hy - 12],
      [15.5, hy - 6.5],
    ]);
    fill(ctx, '#bfefff');
    poly(ctx, [
      [19, hy - 6.5],
      [22, hy - 13],
      [22, hy - 5],
    ]);
    fill(ctx, '#bfefff');
    px(ctx, 12, hy - 10, 1, 2, '#ffffff');
    px(ctx, 21, hy - 11, 1, 3, '#ffffff');
    // hair strands back
    poly(ctx, [
      [10.5, hy],
      [6 - flow, hy + 4],
      [10, hy + 5],
    ]);
    fill(ctx, p.hairShade);
  } else {
    // Ember: blazing flame hair swept back
    poly(ctx, [
      [10, hy + 2],
      [6 - flow, hy - 4],
      [11, hy - 3],
      [10 - flow * 0.5, hy - 10],
      [15, hy - 6],
      [16, hy - 12],
      [19, hy - 6],
      [23, hy - 8],
      [23.5, hy - 2],
      [20, hy - 2.5],
      [17, hy - 1],
      [13, hy + 2],
    ]);
    fill(ctx, p.hair);
    poly(ctx, [
      [12, hy - 3],
      [13, hy - 8],
      [15.5, hy - 4],
      [17, hy - 8],
      [18, hy - 3],
    ]);
    fill(ctx, p.accent);
    px(ctx, 16, hy - 9, 1, 2, '#fff3c4');
  }
}

/** Head-and-shoulders portrait cropped from the idle frame. */
export function drawGuardianPortrait(ctx: Ctx, sheet: CanvasImageSource, bg: string, accent: string): void {
  ctx.clearRect(0, 0, 36, 36);
  rr(ctx, 1, 1, 34, 34, 7);
  const grad = ctx.createLinearGradient(0, 0, 0, 36);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#0d0a1a');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  rr(ctx, 2, 2, 32, 32, 6);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  // crop x 6..30, y 0..22 of frame 0 and scale ×1.5
  ctx.drawImage(sheet, 5, 0, 24, 24, 0, 2, 36, 36);
  ctx.restore();
  rr(ctx, 1, 1, 34, 34, 7);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/* ------------------------------------------------------------------ Umbra boss */

/** 4 frames × 64×64. Frames 2-3 expose the glowing (vulnerable) core. */
export function drawUmbraSheet(ctx: Ctx): void {
  ctx.clearRect(0, 0, 256, 64);
  for (let i = 0; i < 4; i++) {
    const ox = i * 64;
    ctx.save();
    ctx.translate(ox, 0);
    drawUmbra(ctx, i % 2 === 0 ? 0 : -2, i >= 2, i);
    ctx.restore();
    pixelize(ctx, ox, 0, 64, 64, '#07040d');
  }
}

function drawUmbra(ctx: Ctx, hover: number, exposed: boolean, frame: number): void {
  const h = hover;
  const wave = frame % 2 === 0 ? 0 : 2;

  // Shadow aura wisps behind
  ctx.globalAlpha = 0.75;
  poly(ctx, [
    [10, 30 + h],
    [3, 20 + h + wave],
    [8, 40 + h],
    [2, 52 + h - wave],
    [14, 50 + h],
  ]);
  fill(ctx, '#3a1f5c');
  poly(ctx, [
    [54, 30 + h],
    [61, 20 + h - wave],
    [56, 40 + h],
    [62, 52 + h + wave],
    [50, 50 + h],
  ]);
  fill(ctx, '#3a1f5c');
  ctx.globalAlpha = 1;

  // Tattered robe with zig-zag hem
  const hem: Array<[number, number]> = [];
  for (let x = 46; x >= 18; x -= 4) {
    const down = ((x / 4) % 2 === 0 ? 62 : 57) - (frame % 2 === 0 ? 0 : (x / 4) % 2 === 0 ? 2 : -1);
    hem.push([x, down + h]);
  }
  poly(ctx, [[24, 20 + h], [40, 20 + h], [49, 56 + h], ...hem, [15, 56 + h]]);
  fill(ctx, '#1d1230');
  // robe shading & trim
  poly(ctx, [
    [32, 22 + h],
    [40, 20 + h],
    [49, 56 + h],
    [36, 58 + h],
  ]);
  fill(ctx, '#2a1a45');
  ctx.strokeStyle = exposed ? '#ff5a6e' : '#7b52ab';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(24, 22 + h);
  ctx.lineTo(16, 56 + h);
  ctx.moveTo(40, 22 + h);
  ctx.lineTo(48, 56 + h);
  ctx.stroke();

  // Pauldrons
  ell(ctx, 21, 23 + h, 6, 4);
  fill(ctx, '#3b2a5e');
  ell(ctx, 43, 23 + h, 6, 4);
  fill(ctx, '#3b2a5e');
  poly(ctx, [
    [15, 22 + h],
    [12, 16 + h],
    [19, 20 + h],
  ]);
  fill(ctx, '#53357a');
  poly(ctx, [
    [49, 22 + h],
    [52, 16 + h],
    [45, 20 + h],
  ]);
  fill(ctx, '#53357a');

  // Shadow claws
  const claw = (x: number, dir: number) => {
    ell(ctx, x, 42 + h + wave * 0.5, 4, 5);
    fill(ctx, '#2a1a45');
    for (let k = 0; k < 3; k++) {
      poly(ctx, [
        [x - 3 + k * 3, 45 + h + wave * 0.5],
        [x - 3 + k * 3 + dir, 51 + h + wave * 0.5],
        [x - 1 + k * 3, 45 + h + wave * 0.5],
      ]);
      fill(ctx, '#c8b6ff');
    }
  };
  claw(13, -1);
  claw(51, 1);

  // Hood / dark face
  circ(ctx, 32, 19 + h, 10);
  fill(ctx, '#140b22');
  ell(ctx, 32, 21 + h, 7, 6);
  fill(ctx, '#05030a');

  // Burning eyes
  const eye = exposed ? '#ffd36b' : '#ff5a6e';
  poly(ctx, [
    [26, 19 + h],
    [30, 20 + h],
    [29, 22 + h],
    [26, 21 + h],
  ]);
  fill(ctx, eye);
  poly(ctx, [
    [38, 19 + h],
    [34, 20 + h],
    [35, 22 + h],
    [38, 21 + h],
  ]);
  fill(ctx, eye);
  px(ctx, 27, 20 + h, 1, 1, '#ffffff');
  px(ctx, 36, 20 + h, 1, 1, '#ffffff');

  // Horned iron crown
  poly(ctx, [
    [22, 12 + h],
    [42, 12 + h],
    [42, 9 + h],
    [39, 4 + h],
    [36, 9 + h],
    [32, 1 + h],
    [28, 9 + h],
    [25, 4 + h],
    [22, 9 + h],
  ]);
  fill(ctx, '#e0b04a');
  px(ctx, 22, 11 + h, 20, 1, '#8a6420');
  px(ctx, 31, 9 + h, 2, 2, '#ff5a6e');
  poly(ctx, [
    [22, 10 + h],
    [15, 2 + h],
    [20, 6 + h],
    [23, 7 + h],
  ]);
  fill(ctx, '#9b94c9');
  poly(ctx, [
    [42, 10 + h],
    [49, 2 + h],
    [44, 6 + h],
    [41, 7 + h],
  ]);
  fill(ctx, '#9b94c9');

  // Corrupted Crystal Core
  poly(ctx, [
    [32, 31 + h],
    [38, 38 + h],
    [32, 46 + h],
    [26, 38 + h],
  ]);
  fill(ctx, exposed ? '#5ee7ff' : '#53357a');
  poly(ctx, [
    [32, 34 + h],
    [35, 38 + h],
    [32, 42 + h],
    [29, 38 + h],
  ]);
  fill(ctx, exposed ? '#ffffff' : '#7b52ab');
  // corruption veins
  ctx.strokeStyle = exposed ? '#bff6ff' : '#9a6cff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(26, 38 + h);
  ctx.lineTo(21, 35 + h);
  ctx.moveTo(38, 38 + h);
  ctx.lineTo(43, 41 + h);
  ctx.moveTo(32, 46 + h);
  ctx.lineTo(31, 52 + h);
  ctx.stroke();
}

export function drawUmbraPortrait(ctx: Ctx, sheet: CanvasImageSource): void {
  ctx.clearRect(0, 0, 36, 36);
  rr(ctx, 1, 1, 34, 34, 7);
  const grad = ctx.createLinearGradient(0, 0, 0, 36);
  grad.addColorStop(0, '#2a1240');
  grad.addColorStop(1, '#0a0512');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  rr(ctx, 2, 2, 32, 32, 6);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, 14, 0, 36, 36, 0, 2, 36, 36);
  ctx.restore();
  rr(ctx, 1, 1, 34, 34, 7);
  ctx.strokeStyle = '#ff5a6e';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/* ------------------------------------------------------------------ enemies & NPC */

/** 2 frames × 32×32 shadow-beetle walker. */
export function drawWalkerSheet(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  for (let f = 0; f < 2; f++) {
    const ox = f * 32;
    ctx.save();
    ctx.translate(ox, 0);
    const sq = f === 0 ? 0 : 1;
    // legs
    for (let k = 0; k < 3; k++) {
      const lx = 9 + k * 6 + (f === 0 ? (k % 2 ? 1 : -1) : k % 2 ? -1 : 1);
      px(ctx, lx, 25, 2, 4, '#1c1233');
    }
    // shell
    ell(ctx, 16, 19 + sq, 11, 8 - sq);
    fill(ctx, '#5c3b9c');
    ell(ctx, 14, 16 + sq, 7, 4);
    fill(ctx, '#7d56c4');
    px(ctx, 16, 12 + sq, 1, 12, '#3d2670');
    // horns
    poly(ctx, [
      [22, 14 + sq],
      [28, 7 + sq],
      [25, 15 + sq],
    ]);
    fill(ctx, '#c8b6ff');
    // face
    ell(ctx, 24, 20 + sq, 5, 4);
    fill(ctx, '#2d1c52');
    px(ctx, 23, 19 + sq, 2, 2, '#ff5a6e');
    px(ctx, 26, 19 + sq, 2, 2, '#ff5a6e');
    px(ctx, 23, 19 + sq, 1, 1, '#ffd3da');
    px(ctx, 24, 23 + sq, 1, 1, '#ffffff');
    px(ctx, 26, 23 + sq, 1, 1, '#ffffff');
    // shell glint
    px(ctx, 11, 14 + sq, 2, 1, '#b79cff');
    ctx.restore();
    pixelize(ctx, ox, 0, 32, 32);
  }
}

/** Robed village elder with a glowing lantern. */
export function drawNpcSprite(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // robe
  poly(ctx, [
    [11, 12],
    [21, 12],
    [24, 29],
    [8, 29],
  ]);
  fill(ctx, '#4e4487');
  poly(ctx, [
    [16, 12],
    [21, 12],
    [24, 29],
    [17, 29],
  ]);
  fill(ctx, '#3c3470');
  px(ctx, 15, 13, 2, 16, '#ffd36b');
  // hood + face
  circ(ctx, 16, 10, 6);
  fill(ctx, '#5d52a0');
  ell(ctx, 17.5, 11, 3.6, 3.4);
  fill(ctx, '#e9c3a0');
  px(ctx, 16, 10, 1, 2, '#2a2040');
  px(ctx, 19, 10, 1, 2, '#2a2040');
  // beard
  poly(ctx, [
    [15, 13],
    [21, 13],
    [18, 18],
  ]);
  fill(ctx, '#f2efff');
  // staff + lantern
  px(ctx, 25, 8, 1, 21, '#7a5a3a');
  rr(ctx, 23, 4, 5, 6, 1);
  fill(ctx, '#ffd36b');
  px(ctx, 24, 6, 3, 2, '#fff7d6');
  pixelize(ctx, 0, 0, 32, 32);
}

/* ------------------------------------------------------------------ biome tiles */

export type TileBiome = 'forest' | 'cavern' | 'aqueduct' | 'citadel' | 'inferno';

interface TilePalette {
  fill: string;
  dark: string;
  light: string;
  top: string;
  topLight: string;
  rim: string;
}

const TILE_PALETTES: Record<TileBiome, TilePalette> = {
  forest: { fill: '#4a3326', dark: '#33231b', light: '#6a4a36', top: '#3fa860', topLight: '#7be399', rim: '#b6f5a8' },
  cavern: { fill: '#262046', dark: '#18142e', light: '#383066', top: '#46518f', topLight: '#6f7fd0', rim: '#5ee7ff' },
  aqueduct: { fill: '#1e3a56', dark: '#13283e', light: '#2e5478', top: '#2f7a6a', topLight: '#55b49a', rim: '#9ff0d0' },
  citadel: { fill: '#2e4668', dark: '#1f3150', light: '#4a6a92', top: '#cfefff', topLight: '#ffffff', rim: '#ffffff' },
  inferno: { fill: '#2a141b', dark: '#1a0b10', light: '#43212a', top: '#5a2a2e', topLight: '#7d3a3c', rim: '#ff7a2f' },
};

export function drawTileFill(ctx: Ctx, biome: TileBiome, seed: number): void {
  const p = TILE_PALETTES[biome];
  const rand = seededRandom(seed);
  ctx.fillStyle = p.fill;
  ctx.fillRect(0, 0, 32, 32);

  if (biome === 'aqueduct' || biome === 'citadel') {
    // Masonry bricks (two staggered courses, seamless)
    ctx.fillStyle = p.dark;
    ctx.fillRect(0, 15, 32, 1);
    ctx.fillRect(0, 31, 32, 1);
    ctx.fillRect(15, 0, 1, 15);
    ctx.fillRect(0, 16, 1, 15);
    ctx.fillRect(31, 16, 1, 15);
    ctx.fillStyle = p.light;
    ctx.fillRect(1, 0, 13, 1);
    ctx.fillRect(17, 0, 13, 1);
    ctx.fillRect(2, 16, 28, 1);
    if (biome === 'aqueduct') {
      ctx.fillStyle = 'rgba(85,180,154,0.35)';
      ctx.fillRect(3 + Math.floor(rand() * 8), 13, 6, 2);
      ctx.fillRect(18 + Math.floor(rand() * 8), 29, 5, 2);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(4, 4, 2, 2);
      ctx.fillRect(22, 20, 2, 2);
    }
  } else {
    // Organic earth / rock with pebbles and strata
    ctx.fillStyle = p.dark;
    ctx.fillRect(0, 24, 32, 8);
    for (let i = 0; i < 7; i++) {
      const x = Math.floor(rand() * 27) + 1;
      const y = Math.floor(rand() * 26) + 2;
      const w = 3 + Math.floor(rand() * 3);
      ctx.fillStyle = p.light;
      ctx.fillRect(x, y, w, 2);
      ctx.fillStyle = p.dark;
      ctx.fillRect(x, y + 2, w, 1);
    }
    if (biome === 'cavern') {
      // embedded crystal shards
      ctx.fillStyle = '#5ee7ff';
      const cx = 6 + Math.floor(rand() * 18);
      ctx.fillRect(cx, 14, 2, 3);
      ctx.fillRect(cx + 1, 12, 1, 2);
      ctx.fillStyle = '#b48cff';
      ctx.fillRect(cx + 8 > 29 ? cx - 8 : cx + 8, 22, 2, 2);
    } else if (biome === 'inferno') {
      // glowing magma cracks
      ctx.fillStyle = '#ff7a2f';
      const sx = 4 + Math.floor(rand() * 20);
      ctx.fillRect(sx, 10, 1, 4);
      ctx.fillRect(sx + 1, 14, 3, 1);
      ctx.fillRect(sx + 4, 15, 1, 5);
      ctx.fillStyle = '#ffd36b';
      ctx.fillRect(sx + 1, 14, 1, 1);
    } else {
      // roots
      ctx.fillStyle = '#2a1c14';
      ctx.fillRect(8, 0, 1, 6);
      ctx.fillRect(9, 5, 2, 1);
      ctx.fillRect(22, 0, 1, 4);
    }
  }
  // soft bottom shade
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(0, 28, 32, 4);
}

export function drawTileTop(ctx: Ctx, biome: TileBiome, seed: number): void {
  drawTileFill(ctx, biome, seed);
  const p = TILE_PALETTES[biome];
  const rand = seededRandom(seed + 99);

  if (biome === 'forest') {
    ctx.fillStyle = p.top;
    ctx.fillRect(0, 0, 32, 8);
    // dripping grass edge
    for (let x = 0; x < 32; x += 4) {
      const h = 2 + Math.floor(rand() * 4);
      ctx.fillRect(x, 8, 3, h);
    }
    ctx.fillStyle = p.topLight;
    ctx.fillRect(0, 0, 32, 3);
    // tufts
    ctx.fillStyle = p.rim;
    for (let i = 0; i < 4; i++) {
      const x = 2 + Math.floor(rand() * 28);
      ctx.fillRect(x, 0, 1, 2);
    }
    // tiny flower
    if (rand() > 0.4) {
      const fx = 4 + Math.floor(rand() * 24);
      ctx.fillStyle = rand() > 0.5 ? '#ffd36b' : '#ff8fb4';
      ctx.fillRect(fx, 1, 2, 2);
    }
  } else if (biome === 'cavern') {
    ctx.fillStyle = p.top;
    ctx.fillRect(0, 0, 32, 7);
    ctx.fillStyle = p.topLight;
    ctx.fillRect(0, 0, 32, 2);
    // crystal cluster growing on top
    const cx = 6 + Math.floor(rand() * 20);
    ctx.fillStyle = '#5ee7ff';
    ctx.fillRect(cx, 2, 2, 4);
    ctx.fillRect(cx + 2, 3, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx, 2, 1, 1);
    ctx.fillStyle = p.rim;
    ctx.fillRect(0, 0, 32, 1);
  } else if (biome === 'aqueduct') {
    ctx.fillStyle = p.top;
    ctx.fillRect(0, 0, 32, 5);
    for (let x = 0; x < 32; x += 5) {
      ctx.fillRect(x + 1, 5, 2, 1 + Math.floor(rand() * 4));
    }
    ctx.fillStyle = p.topLight;
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillStyle = p.rim;
    ctx.fillRect(3 + Math.floor(rand() * 24), 0, 3, 1);
  } else if (biome === 'citadel') {
    // snow cap with icicles
    ctx.fillStyle = p.top;
    ctx.fillRect(0, 0, 32, 6);
    ctx.fillStyle = '#e8f8ff';
    for (let x = 1; x < 32; x += 6) {
      const h = 2 + Math.floor(rand() * 5);
      ctx.fillRect(x, 6, 2, h);
      ctx.fillRect(x, 6 + h, 1, 1);
    }
    ctx.fillStyle = p.topLight;
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillStyle = '#9fd6f0';
    ctx.fillRect(0, 5, 32, 1);
  } else {
    // basalt crust with glowing lava seam
    ctx.fillStyle = p.top;
    ctx.fillRect(0, 0, 32, 7);
    ctx.fillStyle = p.topLight;
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillStyle = p.rim;
    ctx.fillRect(0, 7, 32, 1);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(4 + Math.floor(rand() * 20), 7, 4, 1);
    ctx.fillStyle = '#1a0b10';
    ctx.fillRect(10, 2, 1, 4);
    ctx.fillRect(24, 3, 1, 3);
  }
}

export function drawTileOneway(ctx: Ctx, biome: TileBiome): void {
  ctx.clearRect(0, 0, 32, 32);
  const body =
    biome === 'forest'
      ? ['#a8703e', '#e3a868', '#6b4423']
      : biome === 'cavern'
        ? ['#3d4c8c', '#5ee7ff', '#262f5c']
        : biome === 'aqueduct'
          ? ['#2d6891', '#7fd8ff', '#1a4060']
          : biome === 'citadel'
            ? ['#6ba8c9', '#e6fbff', '#3f6e8c']
            : ['#7a3329', '#ffb347', '#4a1c16'];
  const [main, rim, shade] = body;
  ctx.fillStyle = shade;
  ctx.fillRect(0, 5, 32, 9);
  ctx.fillStyle = main;
  ctx.fillRect(0, 5, 32, 6);
  ctx.fillStyle = rim;
  ctx.fillRect(0, 5, 32, 2);
  // plank seams / bolts
  ctx.fillStyle = shade;
  ctx.fillRect(15, 7, 1, 6);
  ctx.fillStyle = rim;
  ctx.fillRect(4, 9, 1, 1);
  ctx.fillRect(27, 9, 1, 1);
  // support brackets
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(5, 14, 3, 5);
  ctx.fillRect(24, 14, 3, 5);
}
