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
import { ALL_POSES, HERO_FRAME, solve, type Build, type Pose, type Skeleton } from './rig';

/**
 * Guardian costume & anatomy painters (`src/art/guardians.ts`).
 *
 * Arin has three story forms, so the hero on screen always reflects the powers earned:
 *   wanderer   -> hooded traveller with a chipped shard blade
 *   shardbound -> crystal has grown over the sword arm (after the Crystal Dash shrine)
 *   awakened   -> the Crystal Guardian, crowned and winged (Umbra finale / ending)
 */
export type GuardianLook = 'wanderer' | 'shardbound' | 'awakened' | 'aqua' | 'frost' | 'ember';
export const GUARDIAN_LOOKS: readonly GuardianLook[] = [
  'wanderer',
  'shardbound',
  'awakened',
  'aqua',
  'frost',
  'ember',
];

interface LookSpec {
  build: Build;
  /** Multiplier on limb thickness. */
  bulk: number;
  chest: number;
  waist: number;
  skin: Ramp;
  suit: Ramp;
  plate: Ramp;
  cloth: Ramp;
  trim: string;
  glow: string;
  rim: string;
  /** Signature weapon carry while standing / while moving (absolute degrees). */
  rest: number;
  trail: number;
}

const SPECS: Record<GuardianLook, LookSpec> = {
  wanderer: {
    build: { thigh: 15, shin: 15, torso: 20, upperArm: 10, foreArm: 10, neck: 2.2, head: 4.6 },
    bulk: 0.94,
    chest: 6.6,
    waist: 4.6,
    skin: ['#8fb4c9', '#57798f', '#2b4157'],
    suit: ['#4a5380', '#2c3259', '#171a36'],
    plate: ['#a8835c', '#6d4f3a', '#382720'],
    cloth: ['#2f8fa8', '#17607c', '#0b3148'],
    trim: '#d9b27c',
    glow: '#5ee7ff',
    rim: '#63dcff',
    rest: 28,
    trail: -62,
  },
  shardbound: {
    build: { thigh: 15.2, shin: 15.2, torso: 20.6, upperArm: 10.2, foreArm: 10.2, neck: 2.2, head: 4.6 },
    bulk: 1.02,
    chest: 7.2,
    waist: 4.9,
    skin: ['#9cc9de', '#5d86a0', '#2b4560'],
    suit: ['#4a5a94', '#293262', '#14183a'],
    plate: ['#b9cbe6', '#6d82ab', '#2f3c63'],
    cloth: ['#31a3c4', '#176a8e', '#0a3452'],
    trim: '#e8c987',
    glow: '#5ee7ff',
    rim: '#7feaff',
    rest: 28,
    trail: -62,
  },
  awakened: {
    build: { thigh: 15.8, shin: 15.8, torso: 21.4, upperArm: 10.6, foreArm: 10.6, neck: 2.2, head: 4.7 },
    bulk: 1.12,
    chest: 8,
    waist: 5.2,
    skin: ['#e2fbff', '#86d8f2', '#3d86b4'],
    suit: ['#4f74c4', '#2b3f8c', '#151d52'],
    plate: ['#ffffff', '#b3ddf4', '#5484b8'],
    cloth: ['#8af0ff', '#3aa9dc', '#1c4f9c'],
    trim: '#ffdf8e',
    glow: '#8ff4ff',
    rim: '#ffffff',
    rest: 24,
    trail: -64,
  },
  aqua: {
    build: { thigh: 15.4, shin: 15.6, torso: 19.6, upperArm: 10, foreArm: 10, neck: 2.6, head: 4.4 },
    bulk: 0.92,
    chest: 6.4,
    waist: 4.2,
    skin: ['#8fe3ea', '#3fa3bd', '#1b5679'],
    suit: ['#2f7fb8', '#17487f', '#0b2449'],
    plate: ['#d8fbf4', '#66bfc9', '#22678c'],
    cloth: ['#56c8f5', '#2276c4', '#123d7e'],
    trim: '#ffe2a8',
    glow: '#4fc3ff',
    rim: '#7fe0ff',
    rest: 172,
    trail: -78,
  },
  frost: {
    build: { thigh: 16, shin: 16, torso: 22.4, upperArm: 11.2, foreArm: 11, neck: 1.6, head: 4.9 },
    bulk: 1.3,
    chest: 9.4,
    waist: 6.6,
    skin: ['#a9d3ee', '#5f90ba', '#2d4f78'],
    suit: ['#3f5f90', '#22365c', '#101b34'],
    plate: ['#cfe6f7', '#6591ba', '#263f66'],
    cloth: ['#3d68a3', '#1f3f72', '#0f2144'],
    trim: '#d6e9f7',
    glow: '#bfefff',
    rim: '#e6faff',
    rest: 212,
    trail: -70,
  },
  ember: {
    build: { thigh: 14.8, shin: 15, torso: 21.4, upperArm: 10.8, foreArm: 10.8, neck: 1.4, head: 4.8 },
    bulk: 1.32,
    chest: 9.6,
    waist: 6.4,
    skin: ['#7c4b45', '#43262a', '#1d1117'],
    suit: ['#5c3434', '#341c22', '#180c12'],
    plate: ['#e8a45c', '#8a4526', '#3a1815'],
    cloth: ['#d9512c', '#8c2420', '#3f0f17'],
    trim: '#ffcf6b',
    glow: '#ff7a2f',
    rim: '#ffa24a',
    rest: 214,
    trail: -72,
  },
};

const RAD = Math.PI / 180;
const between = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function isArin(l: GuardianLook): boolean {
  return l === 'wanderer' || l === 'shardbound' || l === 'awakened';
}

type Torso = (v: number, u: number) => Pt;

/** Paint a figure with feet on (0,0), facing right, in rig units. */
function paintFigure(ctx: Ctx, look: GuardianLook, pose: Pose): void {
  const s = SPECS[look];
  const k = solve(pose, s.build);
  const b = s.bulk;
  const lean = k.lean * RAD;
  const up: Pt = [Math.sin(lean), -Math.cos(lean)];
  const rt: Pt = [Math.cos(lean), Math.sin(lean)];
  /** Torso-local point: v = towards the front, u = up the spine. */
  const T: Torso = (v, u) => [
    k.hip[0] + rt[0] * v + up[0] * u,
    k.hip[1] + rt[1] * v + up[1] * u,
  ];
  const H = s.build.torso;

  if (look === 'awakened') wings(ctx, s, T, H, pose);
  cape(ctx, look, s, T, H, pose);

  // Far arm & far leg sit one step darker for depth.
  const far: Ramp = [s.suit[1], s.suit[2], s.suit[2]];
  const farPlate: Ramp = [s.plate[1], s.plate[2], s.plate[2]];
  drawArm(ctx, look, s, k.shoulderB, k.elbowB, k.handB, far, farPlate, b, false, pose);
  drawLeg(ctx, look, s, k.hip, k.kneeB, k.footB, far, farPlate, b, pose, 1.6);
  drawLeg(ctx, look, s, k.hip, k.kneeF, k.footF, s.suit, s.plate, b, pose, -1);

  drawTorso(ctx, look, s, T, H, pose);
  drawHead(ctx, look, s, k, pose);
  drawWeapon(ctx, look, s, k, pose);
  drawArm(ctx, look, s, k.shoulderF, k.elbowF, k.handF, s.suit, s.plate, b, true, pose);
  pauldron(ctx, look, s, k, pose);
}

/* ------------------------------------------------------------------ cloth */

function cape(ctx: Ctx, look: GuardianLook, s: LookSpec, T: Torso, H: number, p: Pose): void {
  const wave = Math.sin(p.phase * Math.PI * 2);
  const wave2 = Math.cos(p.phase * Math.PI * 2);
  const c = s.chest;
  const a = T(-c * 0.35, H * 0.98);
  const a2 = T(c * 0.45, H * 0.94);
  const len = look === 'awakened' ? 45 : look === 'frost' ? 40 : look === 'aqua' ? 38 : 37;
  const f = Math.max(-0.5, p.flow);
  const back = 6 + f * len * 0.92;
  const drop = len * (1 - Math.max(0, f) * 0.72) * (1 - p.billow * 0.42);
  const tip: Pt = [a[0] - back - wave * 1.8 - p.billow * 12, a[1] + drop + wave2 * 1.6];
  const inner: Pt = [
    a[0] - back * 0.36 + 5 - p.billow * 5,
    a[1] + drop * (1 + f * 0.16) + 1 - wave * 1.2,
  ];
  const midBack: Pt = [a[0] - back * 0.62 - 5 - p.billow * 9, a[1] + drop * 0.4 + wave * 2.2];
  const midIn: Pt = [a[0] - back * 0.22 + 3, a[1] + drop * 0.5 + wave2 * 1.4];

  // Hem broken into torn tongues
  const tongues = look === 'wanderer' ? 5 : 4;
  ctx.beginPath();
  ctx.moveTo(a2[0], a2[1]);
  ctx.quadraticCurveTo(a[0] - 3, a[1] - 2, a[0] - 3.4, a[1] + 3);
  ctx.quadraticCurveTo(midBack[0], midBack[1], tip[0], tip[1]);
  for (let i = 1; i <= tongues; i++) {
    const mid = between(tip, inner, (i - 0.5) / tongues);
    const notch = between(mid, a, 0.1);
    const end = between(tip, inner, i / tongues);
    ctx.lineTo(notch[0], notch[1]);
    ctx.lineTo(end[0] + (i % 2 ? 0.8 : -0.6), end[1] + (i % 2 ? 1.6 : -0.4));
  }
  ctx.quadraticCurveTo(midIn[0], midIn[1], a2[0], a2[1]);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, a, tip, s.cloth);
  ctx.fill();

  // Folds
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 3; i++) {
    const t = 0.22 + i * 0.27;
    const e = between(tip, inner, t);
    const m = between(midBack, midIn, t);
    ctx.beginPath();
    ctx.moveTo(a[0] - 1 + i, a[1] + 3);
    ctx.quadraticCurveTo(m[0], m[1], e[0], e[1] + 2);
    ctx.strokeStyle = i % 2 ? rgba(s.cloth[2], 0.85) : rgba(s.cloth[0], 0.45);
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }
  ctx.restore();
}

function wings(ctx: Ctx, s: LookSpec, T: Torso, H: number, p: Pose): void {
  const o = T(-s.chest * 0.7, H * 0.86);
  const beat = Math.sin(p.phase * Math.PI * 2) * 5 - p.billow * 12 + Math.max(0, p.flow) * 6;
  glow(ctx, o[0] - 12, o[1] - 6, 30, s.glow, 0.35);
  const ramp: Ramp = ['#ffffff', '#9defff', '#4c8fe0'];
  [-128, -146, -166, -188].forEach((deg, i) => {
    const a = (deg - beat * (1 - i * 0.2)) * RAD;
    const d = 5 + i * 1.2;
    shard(ctx, o[0] + Math.cos(a) * d, o[1] + Math.sin(a) * d, 30 - i * 5, 3 - i * 0.35, a, ramp);
  });
}

/* ------------------------------------------------------------------ limbs */

function drawLeg(
  ctx: Ctx,
  look: GuardianLook,
  s: LookSpec,
  hip: Pt,
  knee: Pt,
  foot: Pt,
  suit: Ramp,
  plate: Ramp,
  b: number,
  p: Pose,
  hipOff: number,
): void {
  const h: Pt = [hip[0] + hipOff, hip[1] - 0.5];
  limb(ctx, h, knee, 4.5 * b, 3.1 * b, suit);
  limb(ctx, knee, foot, 3 * b, 1.9 * b, suit);

  // Cuisse
  if (look !== 'wanderer') {
    limb(ctx, between(h, knee, 0.2), between(h, knee, 0.78), 4.1 * b, 3.3 * b, [plate[1], plate[1], plate[2]]);
  }
  // Greave
  limb(ctx, between(knee, foot, 0.16), between(knee, foot, 0.9), 3.15 * b, 2.4 * b, plate);
  line(ctx, [between(knee, foot, 0.24), between(knee, foot, 0.82)], rgba(plate[0], 0.7), 0.7);
  if (look === 'wanderer') {
    for (const t of [0.36, 0.58, 0.78]) {
      const q = between(knee, foot, t);
      line(ctx, [[q[0] - 2.4, q[1] - 0.6], [q[0] + 2.4, q[1] + 0.6]], '#2a1b18', 0.8);
    }
  }
  // Knee guard
  const fx = knee[0] + 1.1;
  const fy = knee[1];
  oval(ctx, fx, fy, 2.7 * b, 3 * b, 0, linear(ctx, [fx + 2, fy - 3], [fx - 2, fy + 3], plate));
  disc(ctx, fx + 0.5, fy - 0.4, 0.8 * b, look === 'ember' || look === 'awakened' ? s.glow : s.trim);

  // Sabaton, pitched with the shin
  const ang = Math.atan2(foot[1] - knee[1], foot[0] - knee[0]) - Math.PI / 2;
  ctx.save();
  ctx.translate(foot[0], foot[1]);
  ctx.rotate(Math.max(-1.1, Math.min(0.9, ang * 0.75)));
  poly(
    ctx,
    [[-2.8 * b, -2.4], [2 * b, -2.6], [4.2 * b, -0.6], [6.4 * b, 1.1], [6.4 * b, 2], [-3 * b, 2]],
    linear(ctx, [0, -3], [0, 2], plate),
  );
  line(ctx, [[-3 * b, 1.8], [6.3 * b, 1.8]], '#0c0a18', 0.8);
  ctx.restore();

  if (look === 'ember') crack(ctx, between(knee, foot, 0.3), between(knee, foot, 0.72), s.glow, p.charge);
}

function drawArm(
  ctx: Ctx,
  look: GuardianLook,
  s: LookSpec,
  sh: Pt,
  el: Pt,
  hand: Pt,
  suit: Ramp,
  plate: Ramp,
  b: number,
  front: boolean,
  p: Pose,
): void {
  const bare = look === 'ember' || look === 'aqua' || look === 'frost';
  const skin: Ramp = front ? s.skin : [s.skin[1], s.skin[2], s.skin[2]];
  limb(ctx, sh, el, 3.5 * b, 2.6 * b, bare ? skin : suit);
  limb(ctx, el, hand, 2.6 * b, 1.9 * b, bare ? skin : suit);
  if (bare) {
    const m = between(sh, el, 0.5);
    disc(ctx, m[0] + 0.6, m[1] - 0.4, 1.1 * b, rgba(skin[0], 0.5));
  }

  const crystalArm = front && (look === 'shardbound' || look === 'awakened');
  if (crystalArm) {
    const ramp: Ramp = ['#effdff', '#62d9f7', '#1f6fae'];
    limb(ctx, between(sh, el, 0.35), el, 3 * b, 2.9 * b, ramp);
    limb(ctx, el, between(el, hand, 0.96), 3 * b, 2.4 * b, ramp);
    const a = Math.atan2(el[1] - hand[1], el[0] - hand[0]);
    const q = between(el, hand, 0.35);
    shard(ctx, q[0], q[1], 9, 1.7, a - 0.45, ramp);
    shard(ctx, q[0], q[1], 6.5, 1.4, a + 0.4, ramp);
    glow(ctx, q[0], q[1], 8 + p.charge * 5, s.glow, 0.25 + p.charge * 0.35);
  } else {
    // Vambrace
    limb(ctx, between(el, hand, 0.14), between(el, hand, 0.86), 3 * b, 2.5 * b, plate);
    line(ctx, [between(el, hand, 0.22), between(el, hand, 0.78)], rgba(plate[0], 0.65), 0.7);
    const c = between(el, hand, 0.2);
    disc(ctx, c[0], c[1], 1 * b, s.trim);
  }
  if (look === 'aqua') {
    // Forearm fin
    const m = between(el, hand, 0.3);
    const dx = el[0] - hand[0];
    const dy = el[1] - hand[1];
    poly(
      ctx,
      [m, [m[0] + dx * 0.75 - 4, m[1] + dy * 0.75 - 1], between(el, hand, 0.8)],
      linear(ctx, m, [m[0] - 4, m[1] - 4], [rgba(s.cloth[0], 0.95), rgba('#d8fbff', 0.85)]),
    );
  }
  // Fist
  disc(ctx, hand[0], hand[1], 2.3 * b, crystalArm ? '#8eeaff' : look === 'ember' ? s.plate[1] : plate[2]);
  disc(ctx, hand[0] + 0.5, hand[1] - 0.6, 1.3 * b, crystalArm ? '#ffffff' : plate[1]);
  if (look === 'ember') {
    crack(ctx, between(sh, el, 0.25), between(sh, el, 0.9), s.glow, p.charge);
    glow(ctx, hand[0], hand[1], 5 + p.charge * 5, s.glow, 0.3 + p.charge * 0.3);
  }
  if (!front && p.charge > 0.75) {
    glow(ctx, hand[0] + 2, hand[1], 9 * p.charge, s.glow, 0.75);
    disc(ctx, hand[0] + 2, hand[1], 1.7, '#ffffff');
  }
}

/** Glowing magma seam. */
function crack(ctx: Ctx, a: Pt, b: Pt, color: string, charge: number): void {
  const m = between(a, b, 0.5);
  const pts: Pt[] = [a, [m[0] + 1.2, m[1] - 1], [m[0] - 0.8, m[1] + 0.8], b];
  line(ctx, pts, rgba(color, 0.55 + charge * 0.4), 1.2);
  line(ctx, pts, rgba('#ffe9a8', 0.5 + charge * 0.5), 0.5);
}

/* ------------------------------------------------------------------ torso */

function drawTorso(ctx: Ctx, look: GuardianLook, s: LookSpec, T: Torso, H: number, p: Pose): void {
  const c = s.chest;
  const w = s.waist;

  // Undersuit / body
  blob(
    ctx,
    [
      T(-w, -2.5),
      T(-w * 1.02, H * 0.28),
      T(-c, H * 0.66),
      T(-c * 0.75, H * 1.02),
      T(c * 0.5, H * 1.05),
      T(c * 1.06, H * 0.72),
      T(w * 1.02, H * 0.28),
      T(w, -2.5),
    ],
    linear(ctx, T(c, H), T(-c, 0), look === 'ember' ? s.skin : s.suit),
  );

  // Cuirass
  const top = H * 0.97;
  poly(
    ctx,
    [
      T(-c * 0.82, top),
      T(c * 0.42, top),
      T(c * 1.02, H * 0.74),
      T(c * 0.92, H * 0.48),
      T(c * 0.25, H * 0.36),
      T(-c * 0.86, H * 0.46),
      T(-c * 1.02, H * 0.72),
    ],
    linear(ctx, T(c, H * 0.9), T(-c, H * 0.4), s.plate),
  );
  line(ctx, [T(c * 0.28, H * 0.94), T(c * 0.34, H * 0.4)], rgba(s.plate[2], 0.9), 0.8);
  line(ctx, [T(c * 0.5, H * 0.9), T(c * 0.94, H * 0.72), T(c * 0.82, H * 0.52)], rgba(s.plate[0], 0.9), 0.9);
  // Segmented abdomen
  for (let i = 0; i < 3; i++) {
    const u = H * (0.33 - i * 0.1);
    line(ctx, [T(-w * 0.75, u - 0.4), T(w * 0.2, u - 1.2), T(w * 0.92, u)], i === 0 ? s.plate[1] : s.plate[2], 1.7);
    line(ctx, [T(w * 0.1, u - 0.8), T(w * 0.85, u + 0.4)], rgba(s.plate[0], 0.5), 0.5);
  }

  // Emblem: the element each Guardian carries
  const e = T(c * 0.5, H * 0.66);
  glow(ctx, e[0], e[1], 7 + p.charge * 7, s.glow, 0.35 + p.charge * 0.45);
  if (isArin(look)) {
    const z = look === 'wanderer' ? 0.75 : look === 'shardbound' ? 1 : 1.35;
    poly(ctx, [[e[0], e[1] - 3.6 * z], [e[0] + 2.2 * z, e[1]], [e[0], e[1] + 3.6 * z], [e[0] - 2.2 * z, e[1]]], s.glow);
    poly(ctx, [[e[0], e[1] - 3.6 * z], [e[0] + 2.2 * z, e[1]], e], '#ffffff');
  } else {
    disc(ctx, e[0], e[1], 2.5, s.trim);
    disc(ctx, e[0], e[1], 1.8, s.glow);
    disc(ctx, e[0] + 0.5, e[1] - 0.6, 0.8, '#ffffff');
  }
  if (look === 'ember') {
    crack(ctx, T(-c * 0.5, H * 0.82), T(-c * 0.1, H * 0.46), s.glow, p.charge);
    crack(ctx, T(w * 0.5, H * 0.3), T(-w * 0.2, H * 0.06), s.glow, p.charge);
  }
  if (look === 'wanderer') {
    line(ctx, [T(-c * 0.7, H * 0.94), T(w * 0.9, H * 0.1)], '#2c1d19', 1.9);
    line(ctx, [T(-c * 0.7, H * 0.94), T(w * 0.9, H * 0.1)], '#8a6444', 0.7);
  }
  if (look === 'aqua') {
    // Scale mail shimmer
    for (let i = 0; i < 7; i++) {
      const q = T(-w * 0.6 + (i % 3) * w * 0.6, H * (0.12 + Math.floor(i / 3) * 0.12));
      ctx.beginPath();
      ctx.arc(q[0], q[1], 1.5, 0.1, Math.PI - 0.1);
      ctx.strokeStyle = rgba('#b9f4ff', 0.6);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }

  // Loin cloth, tassets and belt
  const sway = -p.flow * 9 - p.billow * 2;
  const lc = T(1.4, -1);
  blob(
    ctx,
    [
      [lc[0] - 3.4, lc[1]],
      [lc[0] + 3.2, lc[1]],
      [lc[0] + 2.6 + sway * 0.5, lc[1] + 9],
      [lc[0] + 0.6 + sway, lc[1] + 17],
      [lc[0] - 3 + sway, lc[1] + 15],
    ],
    linear(ctx, lc, [lc[0], lc[1] + 16], s.cloth),
  );
  line(ctx, [[lc[0] + 2.4, lc[1] + 2], [lc[0] + 1.8 + sway * 0.6, lc[1] + 12]], rgba(s.trim, 0.8), 0.6);
  for (const v of [-w * 0.72, w * 0.78]) {
    const q = T(v, 0.5);
    poly(
      ctx,
      [[q[0] - 3, q[1] - 1], [q[0] + 3, q[1] - 1], [q[0] + 2.6, q[1] + 6], [q[0], q[1] + 8.4], [q[0] - 2.8, q[1] + 6]],
      linear(ctx, [q[0] + 3, q[1]], [q[0] - 3, q[1] + 7], s.plate),
    );
  }
  line(ctx, [T(-w * 1.05, 1.6), T(w * 1.08, 1.2)], '#191327', 2.8);
  line(ctx, [T(-w * 1.02, 2.4), T(w * 1.05, 2)], rgba(s.trim, 0.85), 0.6);
  const bk = T(w * 0.45, 1.4);
  disc(ctx, bk[0], bk[1], 1.7, s.trim);
  disc(ctx, bk[0], bk[1], 0.9, s.glow);

  // Collar
  if (look === 'frost') {
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const q = T(-c * 1.12 + t * c * 2.1, H * (0.96 + Math.sin(t * Math.PI) * 0.06));
      blob(
        ctx,
        [
          [q[0] - 2.6, q[1] - 2.6],
          [q[0] + 2.6, q[1] - 2.6],
          [q[0] + 1.8, q[1] + 2.4],
          [q[0] + (t - 0.5) * 3, q[1] + 5.4],
          [q[0] - 2, q[1] + 2.4],
        ],
        i % 2 ? '#e2eef7' : '#9dbcd6',
      );
    }
  } else if (isArin(look)) {
    scarf(ctx, look, s, T, H, p);
  } else {
    line(ctx, [T(-c * 0.55, H * 1.01), T(0, H * 1.09), T(c * 0.45, H * 1.0)], s.plate[1], 2.4);
    line(ctx, [T(-c * 0.5, H * 1.04), T(0, H * 1.12), T(c * 0.42, H * 1.03)], s.trim, 0.7);
  }
}

function scarf(ctx: Ctx, look: GuardianLook, s: LookSpec, T: Torso, H: number, p: Pose): void {
  const wave = Math.sin(p.phase * Math.PI * 2 + 1);
  const o = T(-s.chest * 0.6, H * 1.02);
  const f = p.flow;
  const c1 = look === 'awakened' ? '#ffe9b0' : '#9af2ff';
  const c2 = look === 'awakened' ? '#e0a03c' : '#1c9fc9';
  for (const [k, len] of [[0, 24], [1, 17]] as const) {
    const end: Pt = [
      o[0] - 5 - f * len - k * 2 - p.billow * 3,
      o[1] + len * (1 - Math.max(0, f)) * 0.85 - p.billow * 16 + wave * (2 + k) + k * 3,
    ];
    const m: Pt = [(o[0] + end[0]) / 2 - 2, (o[1] + end[1]) / 2 - wave * 3 - f * 3];
    ctx.beginPath();
    ctx.moveTo(o[0], o[1] - 1.6);
    ctx.quadraticCurveTo(m[0], m[1] - 2, end[0], end[1] - 1);
    ctx.lineTo(end[0] + 1.6, end[1] + 2.6);
    ctx.quadraticCurveTo(m[0], m[1] + 3, o[0] + 1, o[1] + 2);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, o, end, k ? [c2, s.cloth[2]] : [c1, c2]);
    ctx.fill();
  }
  const c = s.chest;
  blob(
    ctx,
    [T(-c * 0.82, H * 0.94), T(-c * 0.6, H * 1.12), T(c * 0.4, H * 1.12), T(c * 0.82, H * 0.96), T(c * 0.2, H * 0.86)],
    linear(ctx, T(c * 0.6, H * 1.1), T(-c * 0.6, H * 0.9), [c1, c2, s.cloth[1]]),
  );
  line(ctx, [T(-c * 0.5, H), T(c * 0.1, H * 0.95), T(c * 0.6, H)], rgba(s.cloth[2], 0.6), 0.8);
}

function pauldron(ctx: Ctx, look: GuardianLook, s: LookSpec, k: Skeleton, p: Pose): void {
  const [x, y] = k.shoulderF;
  const b = s.bulk;
  const R = (look === 'wanderer' ? 3.9 : look === 'frost' || look === 'ember' ? 5.4 : 4.8) * b;
  ctx.save();
  ctx.translate(x - 0.4, y - 0.8);
  ctx.rotate((k.lean * 0.6 - 12) * RAD);
  // Layered lames
  for (let i = 2; i >= 0; i--) {
    ctx.beginPath();
    ctx.ellipse(0, i * 1.9 * b, R * (1 - i * 0.08), R * 0.82, 0, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(R * 0.9, 3 + i * 2, 0, 3.4 + i * 1.9);
    ctx.quadraticCurveTo(-R * 0.9, 3 + i * 2, -R * (1 - i * 0.08), i * 1.9 * b);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, [R * 0.7, -R], [-R * 0.8, R], i ? [s.plate[1], s.plate[2], s.plate[2]] : s.plate);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0.2, R * 0.86, R * 0.68, 0, Math.PI * 1.12, Math.PI * 1.9);
  ctx.strokeStyle = rgba(s.plate[0], 0.95);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  line(ctx, [[-R * 0.95, 1.4], [0, 3.2], [R * 0.92, 1.2]], s.trim, 0.7);

  if (look === 'shardbound' || look === 'awakened') {
    const ramp: Ramp = ['#f2feff', '#6fe0fb', '#2477b5'];
    const n = look === 'awakened' ? 3 : 2;
    for (let i = 0; i < n; i++) {
      shard(ctx, -1.5 - i * 1.8, -R * 0.5, 9.5 - i * 2, 2 - i * 0.3, (-104 - i * 22) * RAD, ramp);
    }
    glow(ctx, -2, -R, 8, s.glow, 0.3 + p.charge * 0.3);
  } else if (look === 'frost') {
    const ramp: Ramp = ['#ffffff', '#b9e4fa', '#5f93c2'];
    for (let i = 0; i < 3; i++) shard(ctx, 2 - i * 3.2, -R * 0.55, 8.5 - i * 1.2, 1.9, (-82 - i * 24) * RAD, ramp);
  } else if (look === 'ember') {
    for (let i = 0; i < 2; i++) {
      poly(
        ctx,
        [[-1 - i * 4, -R * 0.7], [2.4 - i * 4, -R * 0.72], [-1.6 - i * 4.4, -R * 1.5]],
        linear(ctx, [0, -R * 1.5], [0, -R * 0.6], ['#ffd98a', s.plate[2]]),
      );
    }
    line(ctx, [[-R * 0.6, -0.6], [0, -1.6], [R * 0.5, -0.6]], rgba(s.glow, 0.9), 0.9);
  } else if (look === 'aqua') {
    for (let i = 0; i < 4; i++) {
      line(ctx, [[0, 2.6], [-R * 0.8 + i * R * 0.5, -R * 0.5]], rgba(s.plate[2], 0.6), 0.5);
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------- head */

function drawHead(ctx: Ctx, look: GuardianLook, s: LookSpec, k: Skeleton, p: Pose): void {
  const r = s.build.head;
  limb(ctx, [k.neck[0], k.neck[1] + 2], [k.head[0] - 0.6, k.head[1] + 2], 2.5 * s.bulk, 2.3 * s.bulk, [
    s.skin[1],
    s.skin[2],
    s.skin[2],
  ]);

  ctx.save();
  ctx.translate(k.head[0], k.head[1]);
  ctx.rotate((k.lean * 0.5 + p.head) * RAD);
  const wave = Math.sin(p.phase * Math.PI * 2);
  const f = p.flow;

  // Hair / crest that sits behind the skull
  if (look === 'aqua') {
    blob(
      ctx,
      [
        [3, -r * 1.25],
        [-4, -r * 1.5],
        [-9 - f * 5, -2 + wave],
        [-13 - f * 13, 5 - f * 6 + wave * 2 - p.billow * 10],
        [-11 - f * 15, 14 - f * 13 - wave * 2 - p.billow * 14],
        [-6 - f * 8, 9 - f * 6 + wave],
        [-3, 3],
      ],
      linear(ctx, [0, -6], [-18, 8], ['#eafeff', '#4fc6f7', rgba('#1d6fd0', 0.85)]),
    );
    for (let i = 0; i < 3; i++) {
      line(
        ctx,
        [
          [-1 - i, -r * (1.1 - i * 0.2)],
          [-7 - f * 6, -1 + i * 2 + wave],
          [-11 - f * 13, 7 + i * 2 - f * 8 - p.billow * 10],
        ],
        rgba('#eafeff', 0.6),
        0.6,
      );
    }
  } else if (look === 'ember') {
    // Living flame
    glow(ctx, -2, -r * 1.3, 17, '#ff6a1f', 0.6);
    const flame = (sx: number, col: string | CanvasGradient) =>
      blob(
        ctx,
        [
          [r * 0.9, -r * 0.5],
          [r * 0.6, -r * 1.5 * sx],
          [2 - f * 4, -r * (2.5 + wave * 0.2) * sx],
          [-1 - f * 3, -r * 1.6 * sx],
          [-4 - f * 9, -r * (2.5 - wave * 0.25) * sx + f * 5],
          [-4 - f * 4, -r * 1.1 * sx],
          [-9 - f * 11, -r * 1.3 * sx + f * 6],
          [-r * 1.1, 0.5],
          [0, 1],
        ],
        col,
      );
    flame(1, linear(ctx, [0, 0], [-6, -14], ['#ff9a2f', '#ff5a1f', '#d42a1a']));
    flame(0.72, '#ffc247');
    flame(0.45, '#fff0b0');
  } else if (look === 'frost') {
    const ramp: Ramp = ['#ffffff', '#b5e6ff', '#5c97cc'];
    blob(
      ctx,
      [
        [r * 0.6, -r * 1.1],
        [-r * 0.8, -r * 1.25],
        [-r * 1.7 - f * 4, 0],
        [-r * 1.7 - f * 8, r * 1.9 - f * 4 + wave],
        [-r * 0.7, r * 1.3],
        [0, 0],
      ],
      linear(ctx, [0, -r], [-8, r * 2], ['#d9ebf7', '#86abcf', '#42658f']),
    );
    // Swept-back glacier horns
    const horn = (x: number, y: number, z: number, dark: boolean) => {
      const tone = linear(ctx, [x, y], [x - 9 * z, y - 10 * z], dark ? ['#274a76', '#5c97cc', '#b5e6ff'] : ['#3a6496', '#8fcdf2', '#ffffff']);
      poly(ctx, [[x + 1.9 * z, y - 1 * z], [x + 0.4 * z, y - 5 * z], [x - 4 * z, y - 8.4 * z], [x - 12 * z, y - 10.4 * z], [x - 6.2 * z, y - 5.6 * z], [x - 3.4 * z, y - 2 * z], [x - 2.2 * z, y + 1.4 * z]], tone);
      line(ctx, [[x + 0.6 * z, y - 2.4 * z], [x - 3 * z, y - 6 * z], [x - 9 * z, y - 9.2 * z]], rgba(ramp[0], 0.8), 0.6);
    };
    horn(r * 0.75, -r * 0.8, 0.95, true);
    horn(-r * 0.25, -r * 0.75, 1.2, false);
  } else if (look === 'awakened') {
    const ramp: Ramp = ['#ffffff', '#93ecff', '#3f86cf'];
    glow(ctx, 0, -r * 1.2, 14, s.glow, 0.5);
    for (const [d, l] of [[-150, 10], [-126, 13], [-102, 14.5], [-78, 11]] as const) {
      shard(ctx, Math.cos(d * RAD) * r * 0.7, Math.sin(d * RAD) * r * 0.8, l, 1.6, d * RAD, ramp);
    }
  }

  // Skull & jaw
  blob(
    ctx,
    [
      [-r * 0.95, -r * 0.6],
      [0, -r * 1.2],
      [r * 0.95, -r * 0.8],
      [r * 1.02, r * 0.15],
      [r * 0.82, r * 0.95],
      [r * 0.15, r * 1.18],
      [-r * 0.6, r * 0.7],
    ],
    linear(ctx, [r, -r], [-r, r], s.skin),
  );

  if (look === 'awakened') {
    crystalHelm(ctx, s, r);
  } else if (isArin(look)) {
    hood(ctx, look, s, r, f, wave);
  } else if (look === 'aqua') {
    // Ear fin, cheek markings & coral tiara
    poly(
      ctx,
      [[-r * 0.25, -r * 0.35], [-r * 1.7, -r * 1.5], [-r * 1.5, -r * 0.5], [-r * 1.75, r * 0.2], [-r * 0.3, r * 0.45]],
      linear(ctx, [0, 0], [-8, -6], ['#2b8fc4', '#9ff3ff']),
    );
    line(ctx, [[-r * 0.3, 0], [-r * 1.55, -r * 1.25]], rgba('#0f4f86', 0.7), 0.5);
    line(ctx, [[-r * 0.3, 0.2], [-r * 1.45, -r * 0.4]], rgba('#0f4f86', 0.7), 0.5);
    blob(
      ctx,
      [[-r * 0.9, -r * 0.5], [-r * 0.2, -r * 1.35], [r * 0.85, -r * 1.2], [r * 1.0, -r * 0.5], [r * 0.3, -r * 0.65]],
      linear(ctx, [r, -r], [-r, 0], ['#eafeff', '#4fc6f7']),
    );
    line(ctx, [[-r * 0.5, -r * 0.62], [r * 0.4, -r * 0.6], [r * 0.98, -r * 0.5]], s.trim, 0.9);
    disc(ctx, r * 0.8, -r * 0.62, 1, '#ffffff');
    line(ctx, [[r * 0.4, r * 0.62], [r * 0.82, r * 0.55]], rgba('#1b5679', 0.6), 0.5);
    line(ctx, [[r * 0.2, r * 0.2], [r * 0.02, r * 0.6]], rgba('#d8fbff', 0.9), 0.6);
  } else if (look === 'frost') {
    // Stern brow, frozen beard, circlet
    blob(
      ctx,
      [[-r * 0.9, -r * 0.3], [-r * 0.6, -r * 1.2], [r * 0.6, -r * 1.2], [r * 1.0, -r * 0.55], [0, -r * 0.6]],
      linear(ctx, [r, -r], [-r, 0], ['#d4e8f6', '#6f97bf']),
    );
    poly(
      ctx,
      [
        [-r * 0.1, r * 0.25],
        [r * 0.95, r * 0.4],
        [r * 1.05, r * 0.9],
        [r * 0.75, r * 1.9],
        [r * 0.5, r * 1.35],
        [r * 0.2, r * 2.1],
        [-r * 0.1, r * 1.3],
        [-r * 0.55, r * 1.1],
      ],
      linear(ctx, [r, 0], [0, r * 2], ['#e4f2fb', '#8fb6d6', '#41699a']),
    );
    line(ctx, [[-r * 0.8, -r * 0.52], [r * 0.2, -r * 0.5], [r, -r * 0.48]], '#4d7fae', 1.1);
    poly(ctx, [[r * 0.7, -r], [r * 0.95, -r * 0.5], [r * 0.7, -r * 0.2], [r * 0.48, -r * 0.5]], '#ddf7ff');
  } else {
    // Ember: forged half-helm over magma skin
    poly(
      ctx,
      [
        [-r * 1.05, -r * 0.1],
        [-r * 0.85, -r * 1.02],
        [r * 0.15, -r * 1.22],
        [r * 1.0, -r * 0.82],
        [r * 1.12, -r * 0.4],
        [r * 0.2, -r * 0.45],
        [-r * 0.1, r * 0.4],
        [-r * 0.7, r * 0.5],
      ],
      linear(ctx, [r, -r], [-r, r * 0.4], s.plate),
    );
    line(ctx, [[r * 1.08, -r * 0.45], [r * 0.2, -r * 0.5], [-r * 0.08, r * 0.35]], s.trim, 0.8);
    poly(
      ctx,
      [[r * 0.05, r * 0.5], [r * 0.95, r * 0.45], [r * 0.82, r * 1.25], [r * 0.2, r * 1.5]],
      linear(ctx, [r, 0], [0, r], ['#c2702f', '#5b2119']),
    );
    crack(ctx, [r * 0.2, r * 0.1], [r * 0.5, r], s.glow, p.charge);
  }

  // Eyes: pure elemental light, no pupils (Guardians are not human)
  if (p.eyes === 'open') {
    const eye = isArin(look) ? '#c9fbff' : look === 'ember' ? '#fff0a0' : '#ffffff';
    const ey = -r * 0.1;
    glow(ctx, r * 0.66, ey, 5.5, s.glow, 0.85);
    poly(ctx, [[r * 0.34, ey - 0.75], [r * 0.98, ey - 0.2], [r * 0.94, ey + 0.7], [r * 0.46, ey + 0.55]], eye);
    if (look === 'frost' || look === 'aqua') {
      line(ctx, [[r * 0.25, ey - 1.1], [r, ey - 0.6]], s.skin[2], 0.7);
    }
  } else {
    line(ctx, [[r * 0.38, 0], [r * 0.95, 0.2]], rgba(s.glow, 0.8), 0.7);
  }
  ctx.restore();
}

function hood(ctx: Ctx, look: GuardianLook, s: LookSpec, r: number, f: number, wave: number): void {
  blob(
    ctx,
    [
      [r * 0.95, -r * 0.95],
      [r * 0.1, -r * 1.75],
      [-r * 1.25, -r * 1.45],
      [-r * 1.75 - f * 2, -r * 0.1],
      [-r * 1.15, r * 1.25],
      [r * 0.1, r * 1.35],
      [r * 0.35, r * 0.4],
      [r * 0.5, -r * 0.4],
    ],
    linear(ctx, [r, -r * 1.5], [-r * 1.5, r], s.cloth),
  );
  // Cowl drape falling onto the shoulders
  blob(
    ctx,
    [[-r * 0.9, -r * 0.9], [-r * 1.9 - f * 3, r * 0.1 + wave * 0.5], [-r * 2 - f * 5, r * 1.6 - f * 3 + wave], [-r * 0.9, r * 1.5], [-r * 0.5, r * 0.4]],
    linear(ctx, [-r * 0.5, -r], [-r * 2, r * 1.5], [s.cloth[1], s.cloth[2]]),
  );
  // Face lost in shadow
  blob(ctx, [[r, -r * 0.85], [r * 0.3, -r * 0.85], [r * 0.12, r * 0.2], [r * 0.5, r * 1.1], [r, r * 0.7]], '#0c1428');
  line(ctx, [[r * 0.98, -r * 0.98], [r * 0.2, -r], [0, r * 0.1], [r * 0.3, r * 1.15]], rgba(s.cloth[0], 0.9), 0.8);
  if (look === 'shardbound') {
    // Half-mask of grown crystal
    poly(
      ctx,
      [[r * 0.2, r * 0.25], [r * 1.02, r * 0.2], [r * 0.95, r * 0.95], [r * 0.35, r * 1.1]],
      linear(ctx, [r, 0], [0, r], ['#e8fcff', '#57c9ee', '#1f6da6']),
    );
    shard(ctx, -r * 0.2, -r * 1.3, 7, 1.4, -128 * RAD, ['#effdff', '#62d9f7', '#1f6fae']);
  } else {
    // Cloth face wrap
    poly(
      ctx,
      [[r * 0.15, r * 0.3], [r * 0.98, r * 0.22], [r * 0.88, r * 0.95], [r * 0.3, r * 1.15]],
      linear(ctx, [r, 0], [0, r], ['#3d4a73', '#1d2445']),
    );
  }
}

function crystalHelm(ctx: Ctx, s: LookSpec, r: number): void {
  blob(
    ctx,
    [
      [-r * 1.05, -r * 0.5],
      [-r * 0.5, -r * 1.3],
      [r * 0.7, -r * 1.25],
      [r * 1.15, -r * 0.4],
      [r * 0.9, r * 0.5],
      [r * 0.5, r * 1.35],
      [-r * 0.3, r * 0.95],
      [-r * 0.9, r * 0.5],
    ],
    linear(ctx, [r, -r], [-r, r], ['#ffffff', '#c9ecfb', '#6c9cc9']),
  );
  poly(ctx, [[r * 0.15, -r * 0.45], [r * 1.12, -r * 0.3], [r, r * 0.22], [r * 0.3, r * 0.22]], '#12305c');
  line(ctx, [[r * 0.85, -r * 1.1], [r * 0.6, -r * 0.4]], s.trim, 1);
  line(ctx, [[r * 0.6, r * 0.3], [r * 0.5, r * 1.2]], rgba('#6c9cc9', 0.8), 0.7);
}

/* ---------------------------------------------------------------- weapons */

function drawWeapon(ctx: Ctx, look: GuardianLook, s: LookSpec, k: Skeleton, p: Pose): void {
  const deg = p.weapon === 'rest' ? s.rest : p.weapon === 'trail' ? s.trail : p.weapon;
  ctx.save();
  ctx.translate(k.handF[0], k.handF[1]);
  ctx.rotate(Math.atan2(Math.cos(deg * RAD), Math.sin(deg * RAD)));
  const g = 0.25 + p.charge * 0.45;

  if (isArin(look)) {
    const len = look === 'wanderer' ? 24 : look === 'shardbound' ? 30 : 36;
    const w = look === 'wanderer' ? 2 : look === 'shardbound' ? 2.7 : 3.4;
    const ramp: Ramp =
      look === 'wanderer' ? ['#e3f6ff', '#6fb9d8', '#2a5f86'] : ['#ffffff', '#7ee9ff', '#2a86c8'];
    line(ctx, [[-6, 0], [3, 0]], '#3a2634', 2);
    line(ctx, [[-5, 0], [-1, 0]], s.trim, 0.7);
    disc(ctx, -6.4, 0, 1.3, s.trim);
    poly(ctx, [[2.4, -4.4], [4.2, -3.4], [4.6, 0], [4.2, 3.4], [2.4, 4.4], [3, 0]], s.trim);
    glow(ctx, len * 0.6, 0, len * 0.5, s.glow, g);
    poly(ctx, [[4, -w], [len * 0.82, -w * 1.1], [len, -0.2], [4, 0]], ramp[0]);
    poly(ctx, [[4, w], [len * 0.74, w * 0.95], [len, -0.2], [4, 0]], ramp[2]);
    poly(ctx, [[4, -w * 0.4], [len * 0.8, -w * 0.35], [len, -0.2], [len * 0.7, w * 0.35], [4, w * 0.35]], ramp[1]);
    if (look === 'wanderer') {
      poly(ctx, [[len * 0.45, w * 1.1], [len * 0.55, w * 0.2], [len * 0.62, w * 1.1]], '#22466a');
    }
    if (look === 'awakened') {
      shard(ctx, 5, -2.4, 11, 1.5, -0.35, ramp);
      shard(ctx, 5, 2.4, 11, 1.5, 0.35, ramp);
    }
  } else if (look === 'aqua') {
    // Tide trident, gripped mid-shaft
    line(ctx, [[-22, 0], [22, 0]], '#123f63', 2.2);
    line(ctx, [[-22, -0.4], [22, -0.4]], '#8fd8e6', 0.7);
    disc(ctx, -22.5, 0, 1.6, s.trim);
    glow(ctx, 29, 0, 14, s.glow, g + 0.1);
    const tine = (o: number, l: number) =>
      poly(
        ctx,
        [[21, o * 0.5 - 0.9], [27, o - 0.8], [27 + l, o], [27, o + 0.9], [21, o * 0.5 + 0.9]],
        linear(ctx, [21, 0], [36, 0], ['#4aa6c4', '#e9ffff']),
      );
    tine(-5, 6);
    tine(5, 6);
    tine(0, 10);
    line(ctx, [[21, -3.4], [20, 0], [21, 3.4]], s.trim, 1.6);
    disc(ctx, 21.5, 0, 1.7, '#e9ffff');
  } else if (look === 'frost') {
    // Glacier greatsword
    const ramp: Ramp = ['#ffffff', '#b4e4fb', '#5a92c6'];
    line(ctx, [[-9, 0], [4, 0]], '#22324f', 2.6);
    disc(ctx, -9.6, 0, 1.8, ramp[1]);
    poly(ctx, [[2.6, -7], [5.4, -5], [6, 0], [5.4, 5], [2.6, 7], [3.4, 0]], s.plate[1]);
    glow(ctx, 22, 0, 20, s.glow, g * 0.8);
    poly(ctx, [[5, -3.4], [12, -4.6], [17, -3.4], [26, -4.8], [33, -3], [39, 0], [5, 0]], ramp[0]);
    poly(ctx, [[5, 3.4], [13, 4.4], [19, 3.2], [27, 4.4], [33, 2.8], [39, 0], [5, 0]], ramp[2]);
    poly(ctx, [[5, -1.3], [33, -1.2], [39, 0], [33, 1.2], [5, 1.3]], ramp[1]);
  } else {
    // Forge hammer
    line(ctx, [[-10, 0], [26, 0]], '#2c1418', 2.6);
    line(ctx, [[-10, -0.5], [26, -0.5]], '#8f5330', 0.8);
    disc(ctx, -10.4, 0, 1.8, s.trim);
    glow(ctx, 27, 0, 18, s.glow, g + 0.15);
    poly(
      ctx,
      [[20, -8.6], [31, -8.6], [33.5, -6], [33.5, 7], [31, 9.4], [20, 9.4], [18.4, 6], [18.4, -5.6]],
      linear(ctx, [26, -9], [26, 9], ['#8b5a4c', '#4c2a2c', '#21121a']),
    );
    poly(ctx, [[18.6, -9], [33.2, -9], [33.2, -6], [18.6, -6]], s.plate[0]);
    poly(ctx, [[18.6, 6.6], [33.2, 6.6], [33.2, 9.8], [18.6, 9.8]], s.plate[1]);
    line(ctx, [[22, -4], [26, 0], [30, -4]], '#ffcf6b', 1.2);
    line(ctx, [[22, 4.4], [26, 0.4], [30, 4.4]], '#ff8a2f', 1.2);
  }
  ctx.restore();
}

/* ----------------------------------------------------------------- output */

/** Paint one finished pose into `target` with the feet at (x, y), at `scale` px per unit. */
export function drawGuardianPose(
  target: Ctx,
  look: GuardianLook,
  pose: Pose,
  x: number,
  y: number,
  scale: number,
): void {
  compositeFigure(
    target,
    x,
    y,
    scale,
    { left: 62, right: 62, top: 102, bottom: 12 },
    { outline: '#080613', outlineWidth: 0.55, rim: SPECS[look].rim, rimWidth: 0.75, rimAlpha: 0.5, glowAlpha: look === 'awakened' ? 0.6 : 0.8 },
    (ctx) => paintFigure(ctx, look, pose),
  );
}

export function guardianSheetSize(): { w: number; h: number; rows: number } {
  const rows = Math.ceil(ALL_POSES.length / HERO_FRAME.cols);
  return {
    w: HERO_FRAME.w * HERO_FRAME.scale * HERO_FRAME.cols,
    h: HERO_FRAME.h * HERO_FRAME.scale * rows,
    rows,
  };
}

export function drawGuardianSheet(ctx: Ctx, look: GuardianLook): void {
  const { w, h, feetY, cols, scale } = HERO_FRAME;
  ALL_POSES.forEach((pose, i) => {
    const fx = (i % cols) * w * scale;
    const fy = Math.floor(i / cols) * h * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, w * scale, h * scale);
    ctx.clip();
    drawGuardianPose(ctx, look, pose, fx + (w / 2) * scale, fy + feetY * scale, scale);
    ctx.restore();
  });
}
