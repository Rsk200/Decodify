import { CORRUPT_SAVE_KEY, JUDGE_BACKUP_KEY, SAVE_KEY } from '@/config/game';
import { CHARACTER_ORDER } from '@/models/characters';
import {
  defaultSaveV2,
  migrateSaveData,
  type BestEntry,
  type LevelStatEntry,
  type SaveDataV2,
} from '@/models/saveModel';
import type { CharacterId, GameSettings } from '@/types';

export type { BestEntry, LevelStatEntry };
export type SaveData = SaveDataV2;

/** Minimal storage interface so the save system is testable in Node. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function detectStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Progress & settings persistence (Save v2 with lossless v1 -> v2 migration
 * and corrupt-save backup).
 */
export class SaveManager {
  private data: SaveDataV2;

  constructor(private storage: StorageLike | null = detectStorage()) {
    this.data = this.load();
  }

  private load(): SaveDataV2 {
    if (!this.storage) return defaultSaveV2();
    let raw: string | null = null;
    try {
      raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSaveV2();
      const parsed: unknown = JSON.parse(raw);
      return migrateSaveData(parsed);
    } catch {
      // Back up corrupted save payload without crashing (§16).
      if (raw !== null) {
        try {
          this.storage.setItem(CORRUPT_SAVE_KEY, raw);
        } catch {
          // Ignore quota failure.
        }
      }
      return defaultSaveV2();
    }
  }

  private syncMirrors(): void {
    this.data.unlocked = [...this.data.unlockedLevels];
  }

  private persist(): void {
    this.syncMirrors();
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode / quota — progress continues in memory.
    }
  }

  get snapshot(): SaveDataV2 {
    return {
      ...this.data,
      unlocked: [...this.data.unlockedLevels],
      unlockedLevels: [...this.data.unlockedLevels],
      completedLevels: [...this.data.completedLevels],
      unlockedCharacters: [...this.data.unlockedCharacters],
      best: { ...this.data.best },
      levelStats: { ...this.data.levelStats },
      storySeen: {
        ...this.data.storySeen,
        unlocks: { ...this.data.storySeen.unlocks },
      },
      settings: {
        ...this.data.settings,
        bindings: { ...this.data.settings.bindings },
      },
    };
  }

  hasExistingProgress(): boolean {
    return (
      this.data.completedLevels.length > 0 ||
      this.data.unlockedLevels.length > 1 ||
      Object.keys(this.data.best).length > 0
    );
  }

  isUnlocked(levelId: string): boolean {
    return this.data.unlockedLevels.includes(levelId);
  }

  isCompleted(levelId: string): boolean {
    return this.data.completedLevels.includes(levelId);
  }

  unlock(levelId: string): void {
    if (this.isUnlocked(levelId)) return;
    this.data.unlockedLevels.push(levelId);
    this.persist();
  }

  /**
   * Judge Shortcut (`U` on World Map): unlocks every provided level ID AND
   * all playable Guardians + Crystal Dash so judges can test any ability immediately.
   */
  unlockAll(levelIds: string[]): void {
    let changed = false;
    for (const id of levelIds) {
      if (!this.isUnlocked(id)) {
        this.data.unlockedLevels.push(id);
        changed = true;
      }
    }
    for (const charId of CHARACTER_ORDER) {
      if (!this.data.unlockedCharacters.includes(charId)) {
        this.data.unlockedCharacters.push(charId);
        changed = true;
      }
    }
    if (!this.data.crystalDashUnlocked) {
      this.data.crystalDashUnlocked = true;
      changed = true;
    }
    if (changed) this.persist();
  }

  /* ------------------------------------------------------- Judge Mode */

  private judgeMemoryBackup: string | null = null;

  /** True while Judge Mode is on (a pre-judge progress snapshot exists). */
  get judgeModeActive(): boolean {
    return this.readJudgeBackup() !== null;
  }

  private readJudgeBackup(): string | null {
    if (!this.storage) return this.judgeMemoryBackup;
    try {
      return this.storage.getItem(JUDGE_BACKUP_KEY) ?? this.judgeMemoryBackup;
    } catch {
      return this.judgeMemoryBackup;
    }
  }

  /**
   * Turn Judge Mode on: snapshot the player's real progress, then unlock everything.
   * Returns false if it was already on.
   */
  enableJudgeMode(levelIds: string[]): boolean {
    if (this.judgeModeActive) {
      this.unlockAll(levelIds);
      return false;
    }
    this.syncMirrors();
    const backup = JSON.stringify(this.data);
    this.judgeMemoryBackup = backup;
    if (this.storage) {
      try {
        this.storage.setItem(JUDGE_BACKUP_KEY, backup);
      } catch {
        // Memory copy still lets this session turn it off.
      }
    }
    this.unlockAll(levelIds);
    return true;
  }

  /**
   * Turn Judge Mode off: restore the progress snapshot taken when it was enabled.
   * Settings changed in the meantime are kept. Returns false if it was not on.
   */
  disableJudgeMode(): boolean {
    const raw = this.readJudgeBackup();
    if (raw === null) return false;
    const settings = this.data.settings;
    try {
      this.data = migrateSaveData(JSON.parse(raw));
    } catch {
      this.data = defaultSaveV2();
    }
    this.data.settings = settings;
    this.judgeMemoryBackup = null;
    if (this.storage) {
      try {
        this.storage.removeItem(JUDGE_BACKUP_KEY);
      } catch {
        // Ignore.
      }
    }
    this.persist();
    return true;
  }

  isCharacterUnlocked(charId: CharacterId): boolean {
    return this.data.unlockedCharacters.includes(charId);
  }

  unlockCharacter(charId: CharacterId): void {
    if (!this.data.unlockedCharacters.includes(charId)) {
      this.data.unlockedCharacters.push(charId);
    }
    this.data.storySeen.unlocks[charId] = true;
    this.persist();
  }

  get crystalDashUnlocked(): boolean {
    return this.data.crystalDashUnlocked;
  }

  unlockCrystalDash(): void {
    if (this.data.crystalDashUnlocked) return;
    this.data.crystalDashUnlocked = true;
    this.persist();
  }

  bestFor(levelId: string): BestEntry | undefined {
    return this.data.best[levelId];
  }

  statsFor(levelId: string): LevelStatEntry | undefined {
    return this.data.levelStats[levelId];
  }

  recordBest(levelId: string, entry: BestEntry): void {
    const previous = this.data.best[levelId];
    this.data.best[levelId] = {
      coins: Math.max(previous?.coins ?? 0, entry.coins),
      score: Math.max(previous?.score ?? 0, entry.score),
    };
    this.persist();
  }

  recordLevelCompletion(
    levelId: string,
    stats: {
      crystals: number;
      totalCrystals: number;
      score: number;
      secretFound: boolean;
      timeMs: number;
      deaths: number;
      bestCombo?: number;
    },
  ): void {
    if (!this.data.completedLevels.includes(levelId)) {
      this.data.completedLevels.push(levelId);
    }
    const prevBest = this.data.best[levelId];
    this.data.best[levelId] = {
      coins: Math.max(prevBest?.coins ?? 0, stats.crystals),
      score: Math.max(prevBest?.score ?? 0, stats.score),
    };

    const prevStat = this.data.levelStats[levelId];
    const bestTimeMs =
      prevStat?.bestTimeMs != null
        ? Math.min(prevStat.bestTimeMs, stats.timeMs)
        : stats.timeMs;

    this.data.levelStats[levelId] = {
      crystals: Math.max(prevStat?.crystals ?? 0, stats.crystals),
      totalCrystals: Math.max(prevStat?.totalCrystals ?? 0, stats.totalCrystals),
      score: Math.max(prevStat?.score ?? 0, stats.score),
      secretFound: Boolean(prevStat?.secretFound || stats.secretFound),
      bestTimeMs,
      deaths: prevStat ? Math.min(prevStat.deaths, stats.deaths) : stats.deaths,
      bestCombo: Math.max(prevStat?.bestCombo ?? 0, stats.bestCombo ?? 0),
    };
    this.persist();
  }

  markSecretFound(levelId: string): void {
    const prev = this.data.levelStats[levelId];
    this.data.levelStats[levelId] = {
      crystals: prev?.crystals ?? 0,
      totalCrystals: prev?.totalCrystals ?? 0,
      score: prev?.score ?? 0,
      secretFound: true,
      bestTimeMs: prev?.bestTimeMs ?? null,
      deaths: prev?.deaths ?? 0,
    };
    this.persist();
  }

  markStorySeen(key: 'prologue' | 'ending'): void {
    this.data.storySeen[key] = true;
    this.persist();
  }

  get storySeen() {
    return this.data.storySeen;
  }

  get settings(): GameSettings {
    return this.data.settings;
  }

  updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.data.settings = {
      ...this.data.settings,
      ...patch,
      bindings: {
        ...this.data.settings.bindings,
        ...(patch.bindings ?? {}),
      },
    };
    this.persist();
    return this.data.settings;
  }

  reset(): void {
    this.data = defaultSaveV2();
    this.judgeMemoryBackup = null;
    try {
      this.storage?.removeItem(JUDGE_BACKUP_KEY);
    } catch {
      // Ignore.
    }
    this.persist();
  }
}

export const save = new SaveManager();
