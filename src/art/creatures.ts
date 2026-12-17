import {
  blob,
  compositeFigure,
  disc,
  glow,
  limb,
  line,
  linear,
  oval,
  poly,
  rgba,
  shard,
  type Ctx,
  type Pt,
  type Ramp,
} from './paint';

/**
 * Umbra, the Dark King, plus the shadow court and kingdom folk (`src/art/creatures.ts`).
 * Every painter draws in logical pixels with the origin documented per function.
 */

const RAD = Math.PI / 180;

/* ------------------------------------------------------------------ Umbra */

export type UmbraPose = 'idle' | 'open' | 'windup' | 'slash' | 'stagger';
export const UMBRA_FRAME = { w: 250, h: 250, ox: 125, oy: 138, scale: 2, cols: 5 } as const;
/** Sheet order: 6 idle, 4 open (core exposed), 2 wind-up, 2 slash, 1 stagger. */
export const UMBRA_FRAMES: ReadonlyArray<{ pose: UmbraPose; t: number }> = [
  ...Array.from({ length: 6 }, (_, i) => ({ pose: 'idle' as const, t: i / 6 })),
  ...Array.from({ length: 4 }, (_, i) => ({ pose: 'open' as const, t: i / 4 })),
  { pose: 'windup', t: 0.2 },
  { pose: 'windup', t: 0.7 },
  { pose: 'slash', t: 0.1 },
  { pose: 'slash', t: 0.6 },
  { pose: 'stagger', t: 0.3 },
];

const IRON: Ramp = ['#8f83b8', '#3d325e', '#150e27'];
const IRON_DARK: Ramp = ['#4d4174', '#221a3c', '#0c0818'];

/** Origin = chest centre. Faces right. Roughly 150 px tall. */
function paintUmbra(ctx: Ctx, pose: UmbraPose, t: number): void {
  const w = Math.sin(t * Math.PI * 2);
  const w2 = Math.cos(t * Math.PI * 2);
  const open = pose === 'open' || pose === 'stagger';
  const hot = open ? '#6ff0ff' : '#ff3f62';
  const lean = pose === 'windup' ? -9 : pose === 'slash' ? 15 : pose === 'stagger' ? -15 : 2 + w;

  glow(ctx, 0, 5, 105, open ? '#2d6fb8' : '#6a1fb0', 0.4);

  // Cloak of living shadow
  const cloak = linear(ctx, [10, -40], [-30, 80], ['#4b2a78', '#22103f', '#0a0516']);
  const trail = pose === 'slash' ? 34 : pose === 'windup' ? -6 : 0;
  const hem: Pt[] = [];
  for (let i = 0; i <= 9; i++) {
    const u = i / 9;
    const spike = i % 2 ? 0 : 17;
    hem.push([-52 - trail + u * 92 + w * 3 * (i % 3), 62 + spike + w2 * 4 * ((i % 3) - 1) - Math.abs(u - 0.5) * 12]);
  }
  ctx.beginPath();
  ctx.moveTo(16, -40);
  ctx.quadraticCurveTo(-24, -52, -34, -20);
  ctx.quadraticCurveTo(-46 - trail * 0.6, 18 + w * 4, hem[0][0], hem[0][1]);
  for (const p of hem.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.quadraticCurveTo(32, 18, 24, -30);
  ctx.closePath();
  ctx.fillStyle = cloak;
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(-18 + i * 6, -34);
    ctx.quadraticCurveTo(-34 + i * 9 - trail * 0.4, 18 + w * 3, -44 + i * 15 - trail * (1 - i / 6), 62);
    ctx.strokeStyle = i % 2 ? rgba('#8a55d6', 0.32) : rgba('#05020b', 0.7);
    ctx.lineWidth = i % 2 ? 2 : 4;
    ctx.stroke();
  }
  // Wisps tearing loose from the cloak
  for (let i = 0; i < 5; i++) {
    const a = i * 1.7 + t * Math.PI * 2;
    const x = -50 - trail + i * 20;
    const y = 74 + Math.sin(a) * 6;
    blob(ctx, [[x, y - 12], [x + 5, y], [x - 3 + Math.sin(a) * 5, y + 15], [x - 6, y]], rgba('#3a1a66', 0.85));
  }

  ctx.save();
  ctx.rotate(lean * RAD);

  // Far arm: open claw gathering shadow
  const fs: Pt = [17, -31];
  const reach = pose === 'windup' ? -70 : pose === 'stagger' ? 60 : 8;
  const fe: Pt = [37, -20 + reach * 0.16];
  const fh: Pt = [57, -24 + reach * 0.3 + w * 2];
  limb(ctx, fs, fe, 8, 6.4, IRON_DARK);
  limb(ctx, fe, fh, 7, 4.6, IRON_DARK);
  for (let i = 0; i < 4; i++) {
    const a = (-38 + i * 27 + w * 4) * RAD;
    const kx = fh[0] + Math.cos(a) * 7;
    const ky = fh[1] + Math.sin(a) * 7;
    line(ctx, [fh, [kx, ky]], '#3d325e', 3);
    shard(ctx, kx, ky, 9, 1.7, a + 0.25, ['#cfc3f2', '#71629c', '#2a2046']);
  }
  glow(ctx, fh[0] + 8, fh[1], 20, hot, pose === 'windup' ? 0.9 : 0.45);

  // Waist robe and tassets
  blob(ctx, [[-17, 12], [17, 12], [24, 40], [14, 70 + w * 2], [0, 58], [-16, 72 - w * 2], [-24, 40]], linear(ctx, [16, 10], [-12, 70], ['#33204f', '#170c2a', '#07030f']));
  for (const [x, l] of [[-15, 27], [-5, 33], [6, 33], [16, 27]]) {
    poly(ctx, [[x - 6, 13], [x + 6, 13], [x + 7, 13 + l * 0.7], [x, 13 + l], [x - 7, 13 + l * 0.7]], linear(ctx, [x + 6, 13], [x - 6, 13 + l], IRON));
    line(ctx, [[x, 16], [x, 11 + l * 0.8]], rgba('#0c0818', 0.8), 1);
  }

  // Cuirass
  blob(ctx, [[-16, 16], [-19, -4], [-28, -24], [-20, -42], [0, -46], [20, -42], [27, -24], [19, -4], [16, 16]], linear(ctx, [24, -40], [-22, 14], IRON));
  line(ctx, [[-20, -30], [-6, -20], [-4, 10]], rgba('#0c0818', 0.85), 1.6);
  line(ctx, [[20, -32], [8, -20], [6, 10]], rgba('#b7abd9', 0.75), 1.3);
  for (let i = 0; i < 3; i++) line(ctx, [[-15 + i, 0 + i * 5], [0, 3 + i * 5], [15 - i, 0 + i * 5]], i % 2 ? '#150e27' : '#55477d', 1.8);

  // Corrupted Crystal Core set in the breastplate
  const cs = open ? 1.3 + w * 0.06 : 1;
  glow(ctx, 1, -18, open ? 46 : 22, hot, open ? 0.95 : 0.6);
  poly(ctx, [[1, -32 * cs + 4], [10 * cs, -18], [1, 1 * cs - 2], [-8 * cs, -18]], open ? '#1d6fb4' : '#4a0f2c');
  poly(ctx, [[1, -28 * cs + 4], [7 * cs, -18], [1, -4 * cs], [-5 * cs, -18]], open ? '#7af2ff' : '#d4244c');
  poly(ctx, [[1, -28 * cs + 4], [7 * cs, -18], [1, -18]], open ? '#ffffff' : '#ff8798');
  for (const [dx, dy] of [[-16, -9], [17, -7], [-12, 9], [13, 11], [0, 15]]) {
    line(ctx, [[1 + dx * 0.4, -18 + dy * 0.6], [1 + dx * 0.75 + 2, -18 + dy * 0.8], [1 + dx, -18 + dy * 1.5]], rgba(hot, 0.85), 1.2);
  }

  // Gorget
  poly(ctx, [[-15, -41], [-9, -51], [10, -51], [16, -41], [1, -35]], linear(ctx, [12, -50], [-10, -36], IRON));

  // Head: a void behind an iron mask
  const hx = 3;
  const hy = -62;
  blob(ctx, [[hx - 12, hy - 4], [hx - 8, hy - 15], [hx + 8, hy - 15], [hx + 13, hy - 4], [hx + 11, hy + 8], [hx + 4, hy + 17], [hx - 6, hy + 12]], linear(ctx, [hx + 12, hy - 14], [hx - 12, hy + 12], ['#6f6296', '#2b2146', '#0a0614']));
  poly(ctx, [[hx - 3, hy - 5], [hx + 12, hy - 5], [hx + 11, hy + 4], [hx + 5, hy + 13], [hx, hy + 5]], '#040209');
  for (let i = 0; i < 4; i++) line(ctx, [[hx + 2 + i * 2.2, hy + 4], [hx + 2.6 + i * 1.9, hy + 10 - i * 0.8]], '#5d5088', 1);
  // Eyes
  glow(ctx, hx + 6, hy - 1, 17, hot, 0.95);
  poly(ctx, [[hx - 1, hy - 3.4], [hx + 4.4, hy - 0.6], [hx + 3.6, hy + 1.6], [hx - 0.6, hy - 0.4]], open ? '#e9ffff' : '#ffd3d8');
  poly(ctx, [[hx + 11.8, hy - 3.4], [hx + 7, hy - 0.6], [hx + 7.4, hy + 1.6], [hx + 11.4, hy - 0.4]], open ? '#e9ffff' : '#ffd3d8');

  // Iron crown with shadow-gold tines
  const gold = linear(ctx, [hx + 12, hy - 34], [hx - 12, hy - 10], ['#ffe9a6', '#c08a34', '#4f3013']);
  poly(
    ctx,
    [
      [hx - 13, hy - 8],
      [hx - 21, hy - 27],
      [hx - 11, hy - 18],
      [hx - 9, hy - 35],
      [hx - 3, hy - 19],
      [hx + 2, hy - 42],
      [hx + 6, hy - 19],
      [hx + 13, hy - 34],
      [hx + 14, hy - 17],
      [hx + 23, hy - 25],
      [hx + 14, hy - 7],
      [hx + 1, hy - 11],
    ],
    gold,
  );
  line(ctx, [[hx - 12, hy - 10], [hx + 1, hy - 13], [hx + 13, hy - 9]], '#ffe9a6', 1.1);
  disc(ctx, hx + 2, hy - 17, 2.8, hot);
  disc(ctx, hx + 2.7, hy - 18, 1.1, '#ffffff');

  // Near pauldron: stacked spiked lames
  for (let i = 2; i >= 0; i--) {
    oval(ctx, -24 - i * 1.5, -33 + i * 7, 15 - i * 1.2, 10 - i, -0.28, linear(ctx, [-12, -44], [-36, -22], i ? IRON_DARK : IRON));
  }
  for (const [d, l] of [[-100, 24], [-128, 27], [-154, 21]]) {
    shard(ctx, -26 + Math.cos(d * RAD) * 7, -35 + Math.sin(d * RAD) * 5, l, 3.6, d * RAD, ['#a79bd0', '#4b3f72', '#191130']);
  }
  ctx.beginPath();
  ctx.ellipse(-24, -33, 13, 8.2, -0.28, Math.PI * 1.1, Math.PI * 1.95);
  ctx.strokeStyle = '#c9bee8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Sword arm
  let shoulder: Pt = [-22, -27];
  let elbow: Pt;
  let hand: Pt;
  let blade: number;
  if (pose === 'windup') {
    elbow = [-38, -46];
    hand = [-27, -66];
    blade = -118 + t * 6;
  } else if (pose === 'slash') {
    elbow = [2, -10];
    hand = [26, 2];
    blade = 14 + t * 16;
  } else if (pose === 'stagger') {
    elbow = [-37, -8];
    hand = [-40, 14];
    blade = 118;
  } else {
    elbow = [-33, -5];
    hand = [-22, 15 + w];
    blade = 72 + w * 2;
  }
  shoulder = [shoulder[0], shoulder[1]];

  // Greatsword "Nightfall"
  ctx.save();
  ctx.translate(hand[0], hand[1]);
  ctx.rotate(blade * RAD);
  glow(ctx, 44, 0, 44, hot, 0.5);
  line(ctx, [[-17, 0], [6, 0]], '#1b1226', 5);
  for (let i = 0; i < 4; i++) line(ctx, [[-14 + i * 4, -2], [-12 + i * 4, 2]], '#7a6aa6', 1);
  disc(ctx, -19, 0, 3.6, '#c08a34');
  poly(ctx, [[5, -15], [11, -8], [12, 0], [11, 8], [5, 15], [7, 0]], linear(ctx, [6, -14], [10, 14], ['#ffe9a6', '#a8742a', '#4f3013']));
  poly(ctx, [[11, -6], [30, -8], [36, -5.4], [66, -7.5], [92, 0], [11, 0]], '#7d6fae');
  poly(ctx, [[11, 6], [24, 8], [31, 5.4], [50, 8], [58, 5], [72, 6], [92, 0], [11, 0]], '#1d1433');
  poly(ctx, [[11, -2], [78, -1.6], [92, 0], [78, 1.6], [11, 2]], open ? '#8ff4ff' : '#ff5674');
  line(ctx, [[30, -7.6], [36, -5], [66, -7], [91, -0.4]], '#d9cff5', 0.9);
  ctx.restore();

  limb(ctx, shoulder, elbow, 9, 7, IRON);
  limb(ctx, elbow, hand, 7.6, 5.4, IRON);
  disc(ctx, elbow[0], elbow[1], 5, '#55477d');
  shard(ctx, elbow[0] - 2, elbow[1] + 2, 12, 2.6, 140 * RAD, ['#a79bd0', '#4b3f72', '#191130']);
  disc(ctx, hand[0], hand[1], 5.8, '#2a2046');
  disc(ctx, hand[0] + 1, hand[1] - 1.4, 3.6, '#6f6296');
  ctx.restore();
}

export function drawUmbraPose(target: Ctx, pose: UmbraPose, t: number, x: number, y: number, scale: number): void {
  compositeFigure(
    target,
    x,
    y,
    scale,
    { left: 125, right: 125, top: 138, bottom: 112 },
    { outline: '#030108', outlineWidth: 1, rim: pose === 'open' || pose === 'stagger' ? '#6ff0ff' : '#b47bff', rimWidth: 1.5, rimAlpha: 0.65, glowAlpha: 0.8 },
    (ctx) => paintUmbra(ctx, pose, t),
  );
}

/* ---------------------------------------------------------- shadow court */

interface SheetPainter {
  w: number;
  h: number;
  frames: number;
  /** Origin of the figure inside a frame. */
  ox: number;
  oy: number;
  outline: string;
  rim: string;
  paint: (ctx: Ctx, t: number, frame: number) => void;
}

/** Husk: armoured shadow beetle. Origin at feet centre, faces right. */
function paintHusk(ctx: Ctx, t: number): void {
  const a = t * Math.PI * 2;
  const bob = Math.abs(Math.sin(a)) * 1.2;
  const leg = (x: number, ph: number, dark: boolean) => {
    const s = Math.sin(a + ph);
    const foot: Pt = [x + s * 4, -Math.max(0, Math.cos(a + ph)) * 3];
    const knee: Pt = [x + 1 + s * 1.5, -8 - bob];
    line(ctx, [[x * 0.6, -11 - bob], knee, foot], dark ? '#120a22' : '#2d1c4d', 3);
    line(ctx, [knee, foot], dark ? '#1f1438' : '#6b4ba6', 1);
  };
  leg(-9, 0.6, true);
  leg(1, 2.7, true);
  leg(10, 4.6, true);
  // Head
  blob(ctx, [[10, -18 - bob], [18, -19 - bob], [22, -11 - bob], [17, -5 - bob], [9, -7 - bob]], linear(ctx, [20, -18], [10, -4], ['#55407f', '#241541', '#0e0720']));
  // Horn
  poly(ctx, [[14, -17 - bob], [18, -17 - bob], [26, -31 - bob], [27, -20 - bob], [20, -12 - bob]], linear(ctx, [26, -30], [15, -14], ['#f0e6ff', '#9c84cf', '#46306f']));
  glow(ctx, 18, -11 - bob, 10, '#ff3f62', 0.9);
  poly(ctx, [[14.5, -13 - bob], [20.5, -12 - bob], [19, -9.6 - bob], [15, -10.6 - bob]], '#ffc9d0');
  line(ctx, [[17, -6 - bob], [21, -4.4 - bob], [20, -2.6 - bob]], '#cdbdf0', 1.2);
  // Carapace
  blob(ctx, [[-19, -8 - bob], [-17, -21 - bob], [-3, -29 - bob], [10, -23 - bob], [14, -11 - bob], [6, -6 - bob], [-12, -5 - bob]], linear(ctx, [6, -28], [-14, -4], ['#a184e6', '#4c2f8c', '#1a0d38']));
  for (const x of [-11, -4, 4]) {
    ctx.beginPath();
    ctx.moveTo(x + 2, -26 - bob + Math.abs(x + 4) * 0.3);
    ctx.quadraticCurveTo(x - 4, -16 - bob, x - 1, -6 - bob);
    ctx.strokeStyle = '#1a0d38';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  for (const [x, y, l] of [[-12, -23, 8], [-4, -27, 9], [4, -25, 7]]) shard(ctx, x, y - bob, l, 2, -112 * RAD, ['#efe6ff', '#9c84cf', '#46306f']);
  line(ctx, [[-14, -20 - bob], [-4, -26 - bob], [6, -23 - bob]], 'rgba(226,210,255,0.75)', 1.1);
  glow(ctx, -4, -15 - bob, 12, '#8a4bff', 0.5);
  leg(-12, 3.6, false);
  leg(-2, 5.6, false);
  leg(8, 1.6, false);
}

/** Wraith: hooded flying shade with scythe-claws. Origin at centre, faces right. */
function paintWraith(ctx: Ctx, t: number): void {
  const w = Math.sin(t * Math.PI * 2);
  const w2 = Math.cos(t * Math.PI * 2);
  glow(ctx, 0, 0, 34, '#7a35e0', 0.45);
  ctx.beginPath();
  ctx.moveTo(8, -16);
  ctx.quadraticCurveTo(-8, -24, -14, -8);
  ctx.quadraticCurveTo(-18, 4 + w * 3, -28, 14 + w2 * 3);
  ctx.lineTo(-17, 13);
  ctx.lineTo(-19, 24 + w * 3);
  ctx.lineTo(-8, 15);
  ctx.lineTo(-5, 27 - w * 3);
  ctx.lineTo(2, 14);
  ctx.lineTo(8, 20 + w2 * 3);
  ctx.quadraticCurveTo(13, 4, 12, -8);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, [6, -18], [-14, 24], ['#6c49b8', '#321a63', '#0d0620']);
  ctx.fill();
  for (let i = 0; i < 3; i++) line(ctx, [[-4 + i * 5, -8], [-9 + i * 5, 4 + w * 2], [-12 + i * 7, 14]], i % 2 ? '#12082a' : 'rgba(176,139,255,0.45)', 1.6);
  // Hood void
  blob(ctx, [[-6, -14], [3, -20], [12, -14], [13, -4], [6, 2], [-3, -2]], '#07030f');
  line(ctx, [[-6, -12], [3, -18], [12, -13]], '#a98bf0', 1.3);
  glow(ctx, 7, -9, 12, '#ff3f62', 0.95);
  poly(ctx, [[2, -11], [6, -9], [5.4, -7], [2, -8.6]], '#ffd3d8');
  poly(ctx, [[12, -11], [8.4, -9], [8.8, -7], [12, -8.6]], '#ffd3d8');
  // Claws
  for (const [x, y, d] of [[10, 2 + w * 2, 10], [4, 8 - w * 2, 40]] as const) {
    line(ctx, [[2, -1], [x, y]], '#2d1759', 3.4);
    for (let i = 0; i < 3; i++) shard(ctx, x, y, 11, 1.4, (d - 24 + i * 24) * RAD, ['#efe6ff', '#9c84cf', '#46306f']);
  }
}

/** Dark sentinel: shield-bearing fallen knight. Origin at feet, faces right. */
function paintSentinel(ctx: Ctx, t: number, frame: number): void {
  const a = t * Math.PI * 2;
  const attack = frame >= 6;
  const s = attack ? 0.5 : Math.sin(a);
  const bob = attack ? 0 : Math.abs(Math.cos(a)) * 1.2;
  const iron: Ramp = ['#8b93b8', '#3c4163', '#151629'];
  const dark: Ramp = ['#42476a', '#1f2138', '#0b0b17'];
  const hip: Pt = [0, -25 - bob];
  const legs = (d: number, r: Ramp) => {
    const knee: Pt = [d * 5 + 2, -13 - bob];
    const foot: Pt = [d * 8, -2];
    limb(ctx, hip, knee, 5.4, 4.2, r);
    limb(ctx, knee, foot, 4.4, 3.2, r);
    poly(ctx, [[foot[0] - 4, foot[1] - 2], [foot[0] + 4, foot[1] - 2], [foot[0] + 8, 0], [foot[0] - 4, 0]], r[1]);
  };
  // Tattered tabard behind
  blob(ctx, [[-4, -45 - bob], [-12, -30], [-19 - s * 2, -8], [-10, -12], [-4, -4 + s * 2], [4, -24]], linear(ctx, [-4, -44], [-14, -4], ['#5a2477', '#2a1042', '#10061c']));
  legs(-s, dark);
  legs(s, iron);
  blob(ctx, [[-8, -24 - bob], [-12, -40 - bob], [-6, -49 - bob], [8, -49 - bob], [13, -40 - bob], [8, -24 - bob]], linear(ctx, [10, -48], [-10, -24], iron));
  glow(ctx, 3, -37 - bob, 13, '#a04bff', 0.7);
  poly(ctx, [[3, -42 - bob], [6, -37 - bob], [3, -32 - bob], [0, -37 - bob]], '#d7b0ff');
  line(ctx, [[-8, -25 - bob], [8, -25 - bob]], '#0b0b17', 3);
  // Helm
  blob(ctx, [[-6, -50 - bob], [-6, -60 - bob], [3, -64 - bob], [10, -58 - bob], [9, -50 - bob], [2, -47 - bob]], linear(ctx, [9, -62], [-6, -48], iron));
  poly(ctx, [[0, -58 - bob], [10, -57 - bob], [9.4, -54.4 - bob], [0, -55 - bob]], '#07030f');
  glow(ctx, 6, -56 - bob, 9, '#ff3f62', 0.95);
  line(ctx, [[3, -56.4 - bob], [9, -56 - bob]], '#ffc9d0', 1.3);
  poly(ctx, [[-4, -61 - bob], [-14, -72 - bob], [-7, -57 - bob]], linear(ctx, [-12, -72], [-4, -58], ['#e6e9fb', '#4c517a']));
  poly(ctx, [[3, -63 - bob], [0, -76 - bob], [7, -62 - bob]], linear(ctx, [0, -76], [5, -62], ['#e6e9fb', '#4c517a']));
  // Spear arm
  const sx = attack ? (frame === 6 ? -12 : 16) : 2;
  const hand: Pt = [sx, -35 - bob];
  line(ctx, [[hand[0] - 26, hand[1] + 3], [hand[0] + 28, hand[1] - 3]], '#20142f', 2.6);
  line(ctx, [[hand[0] - 26, hand[1] + 2.4], [hand[0] + 28, hand[1] - 3.6]], '#7d6d9c', 0.8);
  glow(ctx, hand[0] + 36, hand[1] - 4, 15, '#ff3f62', attack ? 0.9 : 0.4);
  shard(ctx, hand[0] + 26, hand[1] - 3, 20, 4, -6 * RAD, ['#f4e9ff', '#a38bd4', '#4c3576']);
  limb(ctx, [-7, -44 - bob], [(hand[0] - 14) * 0.6, -33 - bob], 4.8, 4, iron);
  limb(ctx, [(hand[0] - 14) * 0.6, -33 - bob], hand, 4, 3, iron);
  // Tower shield
  const shx = attack ? 8 : 13;
  poly(ctx, [[shx - 5, -46 - bob], [shx + 6, -48 - bob], [shx + 9, -30 - bob], [shx + 5, -13 - bob], [shx - 2, -8 - bob], [shx - 7, -16 - bob], [shx - 8, -34 - bob]], linear(ctx, [shx + 8, -46], [shx - 8, -10], ['#a5adcf', '#454b70', '#171930']));
  poly(ctx, [[shx + 1, -38 - bob], [shx + 5, -29 - bob], [shx + 1, -19 - bob], [shx - 3, -29 - bob]], '#6a2bb0');
  line(ctx, [[shx - 5, -45 - bob], [shx + 6, -47 - bob], [shx + 8.4, -30 - bob], [shx + 4.6, -13.6 - bob]], '#dfe4fa', 1.1);
  oval(ctx, -7, -46 - bob, 8, 5.6, -0.3, linear(ctx, [-1, -52], [-14, -40], iron));
}

/** Spitting scale-fish. Origin at centre, faces left like the original sprite. */
function paintSpitter(ctx: Ctx, t: number): void {
  const w = Math.sin(t * Math.PI * 2);
  poly(ctx, [[10, 0], [26, -12 + w * 3], [21, 0], [26, 12 + w * 3]], linear(ctx, [10, 0], [26, 0], ['#2b6c94', rgba('#7fe0ff', 0.85)]));
  poly(ctx, [[-6, -11], [2, -24 - w], [9, -19], [13, -8]], linear(ctx, [0, -24], [4, -8], ['#9ff0ff', '#1f5a82']));
  blob(ctx, [[-18, 2], [-13, -11], [2, -14], [15, -6], [15, 6], [2, 14], [-13, 11]], linear(ctx, [-4, -14], [4, 14], ['#6fd0e2', '#246b95', '#0c2b4a']));
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(-1 + (i % 3) * 5, -6 + Math.floor(i / 3) * 6, 3, -1.2, 1.2);
    ctx.strokeStyle = 'rgba(170,240,255,0.5)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  blob(ctx, [[-19, -2], [-13, -4], [-11, 5], [-18, 7]], '#0a0714');
  for (let i = 0; i < 3; i++) shard(ctx, -17 + i * 2.4, -2.4, 4, 0.9, 80 * RAD, ['#ffffff', '#dbe7ff', '#8fa8c9']);
  glow(ctx, -15, 2, 12, '#ff3f62', 0.7);
  glow(ctx, -7, -6, 9, '#ffd36b', 0.8);
  disc(ctx, -7, -6, 3.4, '#ffd36b');
  oval(ctx, -7.4, -6, 1, 2.8, 0.1, '#140a1a');
  line(ctx, [[-12, -10.4], [-4, -8.6]], '#0c2b4a', 1.8);
  poly(ctx, [[1, 4], [9, 13 + w * 2], [-3, 10]], rgba('#7fe0ff', 0.8));
}

/** Kingdom keepers: robed spirits with a lantern staff. Origin at feet, faces right. */
function paintKeeper(ctx: Ctx, t: number, cloth: Ramp, light: string): void {
  const w = Math.sin(t * Math.PI * 2);
  const b = w * 0.7;
  blob(ctx, [[-8, -40 + b], [-15, -20], [-18, 0], [-6, -1], [4, 0], [14, -1], [10, -22], [7, -40 + b]], linear(ctx, [8, -40], [-12, 0], cloth));
  for (let i = 0; i < 4; i++) line(ctx, [[-3 + i * 2.6, -34], [-9 + i * 6, -2]], i % 2 ? rgba(cloth[0], 0.5) : rgba(cloth[2], 0.9), 1.3);
  poly(ctx, [[1, -36], [6, -36], [7, -8], [4, -4], [1, -8]], linear(ctx, [4, -36], [4, -4], ['#ffe3a0', '#b9853a']));
  poly(ctx, [[4, -24], [5.4, -21], [4, -18], [2.6, -21]], light);
  blob(ctx, [[-11, -38 + b], [-4, -44 + b], [8, -43 + b], [12, -35 + b], [0, -30 + b]], linear(ctx, [8, -44], [-8, -32], [cloth[0], cloth[1], cloth[2]]));
  // Owl-like feathered head
  blob(ctx, [[-7, -46 + b], [-8, -57 + b], [1, -63 + b], [10, -57 + b], [10, -47 + b], [2, -41 + b]], linear(ctx, [9, -62], [-7, -44], ['#f6f1ff', '#b4a9d6', '#5d5288']));
  poly(ctx, [[-6, -57 + b], [-12, -68 + b], [-1, -61 + b]], '#8f83b8');
  poly(ctx, [[6, -61 + b], [12, -70 + b], [10, -57 + b]], '#cfc6ea');
  for (const [x, r] of [[1.4, 3.6], [8.4, 3.1]]) {
    glow(ctx, x, -53 + b, 8, light, 0.7);
    disc(ctx, x, -53 + b, r, '#2a2046');
    disc(ctx, x, -53 + b, r * 0.72, t > 0.8 ? '#5d5288' : light);
    if (t <= 0.8) disc(ctx, x + 0.4, -53 + b, r * 0.28, '#140a1a');
  }
  poly(ctx, [[4, -50 + b], [7, -50 + b], [6, -45 + b]], '#e0a03c');
  // Staff + lantern
  line(ctx, [[17, 0], [16, -56]], '#3a2634', 2.6);
  line(ctx, [[16.4, 0], [15.4, -56]], '#9a7448', 0.9);
  ctx.beginPath();
  ctx.arc(12.6, -58, 5, -0.4, 2.6, true);
  ctx.strokeStyle = '#9a7448';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  glow(ctx, 20, -50 + w, 24, light, 0.75);
  poly(ctx, [[16, -55 + w], [24, -55 + w], [25, -45 + w], [20, -42 + w], [15, -45 + w]], '#4f3013');
  poly(ctx, [[17.4, -53.6 + w], [22.6, -53.6 + w], [23.4, -46 + w], [20, -44 + w], [16.6, -46 + w]], light);
  disc(ctx, 20, -49.6 + w, 1.8, '#ffffff');
  limb(ctx, [5, -36 + b], [15.6, -31 + b], 4, 2.8, cloth);
  disc(ctx, 16, -31 + b, 2.3, '#b4a9d6');
}

/** Pip, the crystal companion: a winged living shard. Origin at centre. */
function paintPip(ctx: Ctx, t: number): void {
  const f = Math.sin(t * Math.PI * 2);
  glow(ctx, 0, 0, 16, '#5ee7ff', 0.85);
  for (const s of [-1, 1]) {
    poly(ctx, [[s * 2.4, -1], [s * 11, -8 - f * 4], [s * 9, 0 - f * 2], [s * 12, 3 + f * 2], [s * 3, 3]], linear(ctx, [0, 0], [s * 11, -5], ['#5ee7ff', rgba('#e9ffff', 0.8)]));
  }
  poly(ctx, [[0, -8.5], [5, -0.5], [0, 8.5], [-5, -0.5]], '#2fb2dc');
  poly(ctx, [[0, -8.5], [5, -0.5], [0, 1]], '#eaffff');
  poly(ctx, [[0, -8.5], [-5, -0.5], [0, 1]], '#9cf3ff');
  disc(ctx, -1.5, 0.4, 1, '#0c2b4a');
  disc(ctx, 2, 0.4, 1, '#0c2b4a');
}

const keeper = (cloth: Ramp, light: string): SheetPainter => ({
  w: 92,
  h: 92,
  frames: 6,
  ox: 46,
  oy: 86,
  outline: '#080613',
  rim: light,
  paint: (c, t) => paintKeeper(c, t, cloth, light),
});

export const CREATURES = {
  walker: { w: 64, h: 48, frames: 6, ox: 32, oy: 42, outline: '#06030e', rim: '#c9a6ff', paint: paintHusk },
  wraith: { w: 80, h: 72, frames: 6, ox: 42, oy: 34, outline: '#06030e', rim: '#c9a6ff', paint: paintWraith },
  sentinel: { w: 136, h: 92, frames: 8, ox: 62, oy: 86, outline: '#06030e', rim: '#b9a6ff', paint: paintSentinel },
  spitter: { w: 64, h: 56, frames: 4, ox: 30, oy: 29, outline: '#04101c', rim: '#9ff0ff', paint: paintSpitter },
  'npc-forest': keeper(['#5f9a6c', '#2b5a44', '#12302a'], '#ffd36b'),
  'npc-cavern': keeper(['#7d68c9', '#41308a', '#1b1346'], '#5ee7ff'),
  'npc-aqueduct': keeper(['#4d9cc9', '#22608f', '#0c2c4d'], '#8ff0ff'),
  'npc-citadel': keeper(['#93b6d9', '#48709f', '#1d3658'], '#dff8ff'),
  'npc-inferno': keeper(['#b9543a', '#70261f', '#2e0d12'], '#ffb347'),
  pip: { w: 32, h: 32, frames: 6, ox: 16, oy: 16, outline: '#062238', rim: '#ffffff', paint: paintPip },
} satisfies Record<string, SheetPainter>;

export const CREATURE_SCALE = 3;

export function drawCreatureFrame(
  target: Ctx,
  id: keyof typeof CREATURES,
  frame: number,
  x: number,
  y: number,
  scale: number,
): void {
  const c: SheetPainter = CREATURES[id];
  compositeFigure(
    target,
    x,
    y,
    scale,
    { left: c.ox, right: c.w - c.ox, top: c.oy, bottom: c.h - c.oy },
    { outline: c.outline, outlineWidth: 0.6, rim: c.rim, rimWidth: 0.9, rimAlpha: 0.55 },
    (ctx) => c.paint(ctx, frame / Math.min(6, c.frames), frame),
  );
}
