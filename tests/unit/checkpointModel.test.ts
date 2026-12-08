import { describe, expect, it } from 'vitest';
import { CheckpointModel } from '@/models/checkpointModel';

describe('CheckpointModel (§10.3)', () => {
  it('enforces a maximum of 3 checkpoints per level', () => {
    expect(
      () =>
        new CheckpointModel({ x: 2, y: 10 }, [
          { x: 10, y: 10 },
          { x: 20, y: 10 },
          { x: 30, y: 10 },
          { x: 40, y: 10 },
        ]),
    ).toThrow(/maximum checkpoints/i);
  });

  it('falls back to playerStart until a checkpoint is activated', () => {
    const cp = new CheckpointModel({ x: 3, y: 15 }, [
      { x: 24, y: 15 },
      { x: 52, y: 15 },
    ]);
    expect(cp.respawnTile()).toEqual({ x: 3, y: 15 });
  });

  it('respawns at the last activated checkpoint and resets section death count on progress', () => {
    const cp = new CheckpointModel({ x: 3, y: 15 }, [
      { x: 24, y: 15 },
      { x: 52, y: 15 },
    ]);

    cp.recordDeath();
    expect(cp.sectionDeaths).toBe(1);

    expect(cp.activate(0)).toBe(true);
    expect(cp.activate(0)).toBe(false);
    expect(cp.respawnTile()).toEqual({ x: 24, y: 15 });
    expect(cp.sectionDeaths).toBe(0);
    expect(cp.totalDeaths).toBe(1);

    cp.recordDeath();
    cp.activate(1);
    expect(cp.respawnTile()).toEqual({ x: 52, y: 15 });
    expect(cp.sectionDeaths).toBe(0);
    expect(cp.totalDeaths).toBe(2);
  });
});
