export type Rank = 'S' | 'A' | 'B' | 'C';

export interface RankInput {
  crystals: number;
  totalCrystals: number;
  secretFound: boolean;
  deaths: number;
  timeMs: number;
  bestCombo: number;
  parMs: number;
}

/** Target clear times per stage. */
export const PAR_MS: Record<string, number> = {
  '1-1': 100_000,
  '1-2': 125_000,
  '1-3': 140_000,
  '1-4': 140_000,
  '1-5': 210_000,
};
export const DEFAULT_PAR_MS = 130_000;

/** 0–100: crystals 35, survival 25, speed 20, secret 12, combat flair 8. */
export function rankScore(r: RankInput): number {
  const crystals = r.totalCrystals > 0 ? Math.min(1, r.crystals / r.totalCrystals) : 1;
  const survival = Math.max(0, 1 - r.deaths * 0.34);
  const over = Math.max(0, r.timeMs / Math.max(1, r.parMs) - 1);
  const speed = Math.max(0, 1 - over);
  const flair = Math.min(1, r.bestCombo / 5);
  return Math.round(crystals * 35 + survival * 25 + speed * 20 + (r.secretFound ? 12 : 0) + flair * 8);
}

export function rankFor(score: number): Rank {
  if (score >= 90) return 'S';
  if (score >= 74) return 'A';
  if (score >= 52) return 'B';
  return 'C';
}
