import type { Pt } from './paint';

/**
 * Skeletal animation rig (`src/art/rig.ts`).
 *
 * A figure is ~63 units tall with its feet on y = 0 and faces right. Angles are in
 * degrees, 0 = straight down and positive = forwards, so 180 is straight up.
 * Pure maths: no canvas, no Phaser, unit-testable in Node.
 */
export interface Pose {
  lean: number;
  head: number;
  /** [shoulder, elbow bend] */
  armF: [number, number];
  armB: [number, number];
  /** [hip, knee bend] */
  legF: [number, number];
  legB: [number, number];
  /** Absolute weapon angle, or 'rest' to use the Guardian's signature carry. */
  weapon: number | 'rest' | 'trail';
  /** 0 = cloth hangs, 1 = cloth streams straight behind. */
  flow: number;
  /** Cloth billows upwards (falling). */
  billow: number;
  /** Extra height above the ground (airborne part of a stride). */
  lift: number;
  /** Elemental charge 0..1 (drives glow intensity). */
  charge: number;
  eyes: 'open' | 'shut';
  /** Phase 0..1 for secondary motion. */
  phase: number;
}

export interface Build {
  thigh: number;
  shin: number;
  torso: number;
  upperArm: number;
  foreArm: number;
  neck: number;
  head: number;
}

export interface Skeleton {
  hip: Pt;
  chest: Pt;
  neck: Pt;
  head: Pt;
  shoulderF: Pt;
  shoulderB: Pt;
  elbowF: Pt;
  elbowB: Pt;
  handF: Pt;
  handB: Pt;
  kneeF: Pt;
  kneeB: Pt;
  footF: Pt;
  footB: Pt;
  lean: number;
}

const RAD = Math.PI / 180;

function step(p: Pt, deg: number, len: number): Pt {
  return [p[0] + Math.sin(deg * RAD) * len, p[1] + Math.cos(deg * RAD) * len];
}

export function solve(pose: Pose, b: Build): Skeleton {
  const origin: Pt = [0, 0];
  const chain = (leg: [number, number]) => {
    const knee = step(origin, leg[0], b.thigh);
    return { knee, foot: step(knee, leg[0] - leg[1], b.shin) };
  };
  const f = chain(pose.legF);
  const k = chain(pose.legB);
  // Plant the lowest foot on the ground, then raise by `lift`.
  const ground = Math.max(f.foot[1], k.foot[1]);
  const hip: Pt = [0, -ground - pose.lift - 2];
  const at = (p: Pt): Pt => [p[0] + hip[0], p[1] + hip[1]];

  const up = 180 - pose.lean;
  const chest = step(hip, up, b.torso * 0.72);
  const neck = step(hip, up, b.torso);
  const head = step(neck, 180 - pose.lean * 0.5 - pose.head, b.neck + b.head);
  const shoulderF: Pt = [chest[0] - 0.8, chest[1] - b.torso * 0.12];
  const shoulderB: Pt = [chest[0] + 2.6, chest[1] - b.torso * 0.14];
  const arm = (s: Pt, a: [number, number]) => {
    const elbow = step(s, a[0] + pose.lean * 0.4, b.upperArm);
    return { elbow, hand: step(elbow, a[0] + a[1] + pose.lean * 0.4, b.foreArm) };
  };
  const af = arm(shoulderF, pose.armF);
  const ab = arm(shoulderB, pose.armB);

  return {
    hip,
    chest,
    neck,
    head,
    shoulderF,
    shoulderB,
    elbowF: af.elbow,
    handF: af.hand,
    elbowB: ab.elbow,
    handB: ab.hand,
    kneeF: at(f.knee),
    kneeB: at(k.knee),
    footF: at(f.foot),
    footB: at(k.foot),
    lean: pose.lean,
  };
}

const BASE: Pose = {
  lean: 4,
  head: 0,
  armF: [-10, 34],
  armB: [14, 42],
  legF: [17, 14],
  legB: [-17, 10],
  weapon: 'rest',
  flow: 0.12,
  billow: 0,
  lift: 0,
  charge: 0.35,
  eyes: 'open',
  phase: 0,
};

const pose = (p: Partial<Pose>): Pose => ({ ...BASE, ...p });
const TAU = Math.PI * 2;

function idle(t: number): Pose {
  const s = Math.sin(t * TAU);
  return pose({
    lean: 4 + s * 1.1,
    head: -s * 1.2,
    armF: [-10 + s * 2, 34 - s * 3],
    armB: [14 - s * 2, 42 + s * 3],
    legF: [17 + s * 0.7, 14 + s * 2],
    legB: [-17 - s * 0.7, 10 + s * 2],
    flow: 0.14 + s * 0.05,
    charge: 0.35 + s * 0.1,
    eyes: t > 0.86 ? 'shut' : 'open',
    phase: t,
  });
}

function run(t: number): Pose {
  const a = t * TAU;
  const leg = (p: number): [number, number] => [
    44 * Math.sin(p) + 10,
    16 + 84 * Math.max(0, Math.cos(p)) ** 1.15,
  ];
  return pose({
    lean: 19,
    head: -9,
    legF: leg(a),
    legB: leg(a + Math.PI),
    armF: [-30 * Math.sin(a) - 12, 62 + 14 * Math.sin(a)],
    armB: [46 * Math.sin(a) + 4, 84],
    weapon: 'trail',
    flow: 0.86 + 0.06 * Math.sin(a * 2),
    lift: 2.6 * Math.abs(Math.sin(a)),
    charge: 0.45,
    phase: (t * 2) % 1,
  });
}

/** Named clips: every Guardian sheet contains these frames in this order. */
export const CLIPS = {
  idle: Array.from({ length: 8 }, (_, i) => idle(i / 8)),
  run: Array.from({ length: 10 }, (_, i) => run(i / 10)),
  jump: [
    pose({ lean: 9, head: -10, legF: [66, 96], legB: [-12, 34], armF: [-34, 40], armB: [108, 48], weapon: 'trail', flow: 0.42, charge: 0.5 }),
    pose({ lean: 6, head: -6, legF: [52, 88], legB: [-22, 44], armF: [-44, 36], armB: [84, 56], weapon: 'trail', flow: 0.3, charge: 0.5, phase: 0.4 }),
  ],
  fall: [
    pose({ lean: 10, head: 8, legF: [38, 58], legB: [-18, 40], armF: [-72, 34], armB: [104, 24], weapon: 'trail', flow: 0.34, billow: 0.8, phase: 0.1 }),
    pose({ lean: 12, head: 9, legF: [34, 46], legB: [-24, 48], armF: [-82, 30], armB: [116, 20], weapon: 'trail', flow: 0.3, billow: 1, phase: 0.6 }),
  ],
  land: [
    pose({ lean: 27, head: -14, legF: [66, 104], legB: [-8, 72], armF: [-42, 30], armB: [34, 22], weapon: 'trail', flow: 0.2, billow: 0.5 }),
    pose({ lean: 15, head: -8, legF: [42, 60], legB: [-14, 40], armF: [-24, 32], armB: [24, 34], flow: 0.2, billow: 0.2 }),
  ],
  dash: [
    pose({ lean: 56, head: -40, legF: [4, 26], legB: [-58, 20], armF: [-84, 8], armB: [-70, 10], weapon: 'trail', flow: 1, lift: 7, charge: 1 }),
    pose({ lean: 60, head: -44, legF: [-2, 30], legB: [-62, 14], armF: [-88, 6], armB: [-74, 8], weapon: 'trail', flow: 1, lift: 7, charge: 1, phase: 0.5 }),
  ],
  /** Overhead cut. */
  strike1: [
    pose({ lean: -8, head: 6, armF: [196, 34], armB: [52, 50], legF: [26, 22], legB: [-24, 16], weapon: 246, flow: 0.2, charge: 0.7 }),
    pose({ lean: 12, head: -4, armF: [134, 12], armB: [-10, 40], legF: [42, 36], legB: [-32, 10], weapon: 128, flow: 0.5, charge: 1 }),
    pose({ lean: 22, head: -10, armF: [74, 8], armB: [-34, 36], legF: [52, 50], legB: [-38, 6], weapon: 66, flow: 0.7, charge: 1 }),
    pose({ lean: 23, head: -10, armF: [40, 14], armB: [-38, 40], legF: [52, 52], legB: [-38, 8], weapon: 22, flow: 0.6, charge: 0.7 }),
  ],
  /** Rising back-cut. */
  strike2: [
    pose({ lean: 20, head: -8, armF: [-46, 18], armB: [40, 50], legF: [44, 46], legB: [-30, 14], weapon: -64, flow: 0.3, charge: 0.7 }),
    pose({ lean: 12, head: -4, armF: [44, 14], armB: [-14, 46], legF: [40, 34], legB: [-32, 10], weapon: 58, flow: 0.6, charge: 1 }),
    pose({ lean: -2, head: 4, armF: [112, 10], armB: [-36, 40], legF: [34, 22], legB: [-34, 8], weapon: 128, flow: 0.7, charge: 1 }),
    pose({ lean: -6, head: 6, armF: [150, 18], armB: [-40, 40], legF: [30, 20], legB: [-30, 10], weapon: 176, flow: 0.5, charge: 0.7 }),
  ],
  cast: [
    pose({ lean: -4, head: 0, armF: [-34, 44], armB: [60, 70], legF: [26, 18], legB: [-24, 14], flow: 0.3, charge: 0.8 }),
    pose({ lean: 13, head: -6, armF: [-40, 34], armB: [88, 6], legF: [38, 32], legB: [-32, 8], flow: 0.62, charge: 1, phase: 0.3 }),
    pose({ lean: 11, head: -5, armF: [-38, 34], armB: [86, 4], legF: [36, 30], legB: [-31, 8], flow: 0.7, charge: 1, phase: 0.7 }),
  ],
  hurt: [
    pose({ lean: -24, head: 22, armF: [66, 30], armB: [82, 34], legF: [34, 30], legB: [4, 44], weapon: 60, flow: -0.3, eyes: 'shut', charge: 0.1, lift: 3 }),
  ],
  wall: [
    pose({ lean: -6, head: 14, armF: [-24, 40], armB: [140, 26], legF: [58, 104], legB: [26, 92], weapon: 'trail', flow: 0.1, billow: 0.7 }),
  ],
  /** Heroic stance for title, unlock and ending art. */
  heroic: [
    pose({ lean: -2, head: 2, armF: [-16, 22], armB: [30, 64], legF: [21, 8], legB: [-21, 5], flow: 0.55, charge: 1, phase: 0.2 }),
  ],
} satisfies Record<string, Pose[]>;

export type ClipName = keyof typeof CLIPS;

export const CLIP_ORDER = Object.keys(CLIPS) as ClipName[];

/** First frame index + length of every clip inside a sheet. */
export const CLIP_FRAMES: Record<ClipName, number[]> = (() => {
  const out = {} as Record<ClipName, number[]>;
  let i = 0;
  for (const name of CLIP_ORDER) out[name] = CLIPS[name].map(() => i++);
  return out;
})();

export const ALL_POSES: Pose[] = CLIP_ORDER.flatMap((n) => CLIPS[n] as Pose[]);

/** Logical frame geometry shared by every Guardian sheet. */
export const HERO_FRAME = { w: 132, h: 112, feetY: 102, cols: 7, scale: 2.5 } as const;
