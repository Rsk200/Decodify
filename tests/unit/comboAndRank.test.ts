import { describe, expect, it } from 'vitest';
import { COMBO_MAX_MULTIPLIER, COMBO_WINDOW_MS, ComboModel } from '@/models/comboModel';
import { rankFor, rankScore, type RankInput } from '@/models/rankModel';

describe('ComboModel', () => {
  it('raises the multiplier every three hits and caps it', () => {
    const c = new ComboModel();
    expect(c.hit(0, 100)).toBe(100);
    expect(c.hit(10, 100)).toBe(100);
    expect(c.hit(20, 100)).toBe(200);
    for (let i = 0; i < 40; i++) c.hit(30 + i, 100);
    expect(c.multiplier).toBe(COMBO_MAX_MULTIPLIER);
  });

  it('expires after the window, remembers the best chain, and breaks on damage', () => {
    const c = new ComboModel();
    c.hit(0, 10);
    c.hit(100, 10);
    expect(c.tick(100 + COMBO_WINDOW_MS)).toBe(false);
    expect(c.tick(101 + COMBO_WINDOW_MS)).toBe(true);
    expect(c.count).toBe(0);
    expect(c.best).toBe(2);
    c.hit(9000, 10);
    c.break();
    expect(c.count).toBe(0);
    expect(c.best).toBe(2);
  });

  it('starts a new chain when a hit lands after expiry without a tick', () => {
    const c = new ComboModel();
    c.hit(0, 10);
    c.hit(COMBO_WINDOW_MS + 1, 10);
    expect(c.count).toBe(1);
  });
});

describe('rank', () => {
  const perfect: RankInput = {
    crystals: 14,
    totalCrystals: 14,
    secretFound: true,
    deaths: 0,
    timeMs: 60_000,
    bestCombo: 6,
    parMs: 75_000,
  };

  it('awards S for a perfect run and C for a rough one', () => {
    expect(rankScore(perfect)).toBe(100);
    expect(rankFor(rankScore(perfect))).toBe('S');
    const rough = { ...perfect, crystals: 2, secretFound: false, deaths: 4, timeMs: 400_000, bestCombo: 0 };
    expect(rankFor(rankScore(rough))).toBe('C');
  });

  it('never divides by zero on stages without crystals', () => {
    expect(rankScore({ ...perfect, crystals: 0, totalCrystals: 0 })).toBe(100);
  });
});
