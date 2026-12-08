import type { TilePoint } from '@/types';

export const MAX_CHECKPOINTS_PER_LEVEL = 3;

export interface CheckpointEntry {
  index: number;
  tile: TilePoint;
  activated: boolean;
}

/**
 * Pure domain model for level checkpoints (§10.3):
 *  - enforces at most 3 checkpoints per level
 *  - tracks activation order and returns the last activated safe respawn point
 *  - falls back to `playerStart` when no checkpoint has been touched
 *  - tracks per-section deaths and dwell time for Pip's HintDirector
 */
export class CheckpointModel {
  private checkpoints: CheckpointEntry[] = [];
  private activeIndex = -1;
  private _sectionDeaths = 0;
  private _totalDeaths = 0;
  private _sectionElapsedMs = 0;

  constructor(
    private playerStart: TilePoint,
    checkpointTiles: TilePoint[] = [],
  ) {
    if (checkpointTiles.length > MAX_CHECKPOINTS_PER_LEVEL) {
      throw new Error(
        `Level exceeds maximum checkpoints (${checkpointTiles.length} > ${MAX_CHECKPOINTS_PER_LEVEL})`,
      );
    }
    this.checkpoints = checkpointTiles.map((tile, index) => ({
      index,
      tile: { x: tile.x, y: tile.y },
      activated: false,
    }));
  }

  get total(): number {
    return this.checkpoints.length;
  }

  get currentIndex(): number {
    return this.activeIndex;
  }

  get sectionDeaths(): number {
    return this._sectionDeaths;
  }

  get totalDeaths(): number {
    return this._totalDeaths;
  }

  get sectionElapsedMs(): number {
    return this._sectionElapsedMs;
  }

  get activatedStates(): boolean[] {
    return this.checkpoints.map((cp) => cp.activated);
  }

  /** Activate a checkpoint by index. Returns true on first activation. */
  activate(index: number): boolean {
    const entry = this.checkpoints[index];
    if (!entry) return false;
    const firstTime = !entry.activated;
    entry.activated = true;
    if (index >= this.activeIndex) {
      if (index > this.activeIndex) {
        this._sectionDeaths = 0;
        this._sectionElapsedMs = 0;
      }
      this.activeIndex = index;
    }
    return firstTime;
  }

  /** Tile coordinate where the player should respawn. */
  respawnTile(): TilePoint {
    if (this.activeIndex >= 0 && this.checkpoints[this.activeIndex]) {
      const { tile } = this.checkpoints[this.activeIndex];
      return { x: tile.x, y: tile.y };
    }
    return { x: this.playerStart.x, y: this.playerStart.y };
  }

  recordDeath(): void {
    this._sectionDeaths += 1;
    this._totalDeaths += 1;
  }

  tickSection(deltaMs: number): void {
    if (deltaMs > 0) this._sectionElapsedMs += deltaMs;
  }
}
