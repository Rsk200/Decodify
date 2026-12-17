import { describe, expect, it } from 'vitest';
import { CREATURES, PROPS, UMBRA_POSES } from '@/art/manifest';
import { ALL_POSES, CLIPS, CLIP_FRAMES, CLIP_ORDER, solve } from '@/art/rig';

const BUILD = { thigh: 12, shin: 12, torso: 18, neck: 3, head: 5, upperArm: 9, foreArm: 9 };

describe('hero rig', () => {
  it('maps every clip to consecutive, non-overlapping sheet frames', () => {
    const all = CLIP_ORDER.flatMap((n) => CLIP_FRAMES[n]);
    expect(all).toEqual(ALL_POSES.map((_, i) => i));
    for (const n of CLIP_ORDER) expect(CLIP_FRAMES[n]).toHaveLength(CLIPS[n].length);
  });

  it('keeps the planted foot on the ground line in every grounded pose', () => {
    for (const clip of ['idle', 'run'] as const) {
      for (const pose of CLIPS[clip]) {
        const s = solve(pose as (typeof ALL_POSES)[number], BUILD as Parameters<typeof solve>[1]);
        const lowest = Math.max(s.footF[1], s.footB[1]);
        expect(lowest).toBeCloseTo(-pose.lift - 2, 5);
      }
    }
  });
});

describe('art manifest', () => {
  it('lists every boss pose and keeps props inside the atlas without overlap', () => {
    for (const pose of ['idle', 'open', 'windup', 'slash', 'stagger']) expect(UMBRA_POSES).toContain(pose);
    expect(Object.keys(CREATURES)).toContain('wraith');
    const boxes = Object.values(PROPS);
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart).toBe(true);
      }
    }
  });
});
