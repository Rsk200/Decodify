/** Combat chain: every hit, stomp or deflect keeps it alive; taking damage or waiting ends it. */
export const COMBO_WINDOW_MS = 2800;
export const COMBO_MAX_MULTIPLIER = 4;

export class ComboModel {
  count = 0;
  best = 0;
  private expiresAt = 0;

  /** ×1 for the first two hits, then one step for every three further hits. */
  get multiplier(): number {
    return Math.min(COMBO_MAX_MULTIPLIER, 1 + Math.floor(this.count / 3));
  }

  /** Registers a hit and returns the points it is worth. */
  hit(nowMs: number, points: number): number {
    if (nowMs > this.expiresAt) this.count = 0;
    this.count += 1;
    this.best = Math.max(this.best, this.count);
    this.expiresAt = nowMs + COMBO_WINDOW_MS;
    return Math.round(points * this.multiplier);
  }

  /** Returns true when the chain ran out on this tick. */
  tick(nowMs: number): boolean {
    if (this.count === 0 || nowMs <= this.expiresAt) return false;
    this.count = 0;
    return true;
  }

  break(): void {
    this.count = 0;
    this.expiresAt = 0;
  }

  reset(): void {
    this.break();
    this.best = 0;
  }
}
