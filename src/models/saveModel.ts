import { CHARACTER_ORDER } from '@/models/characters';
import type { CharacterId, GameSettings, KeyBindings } from '@/types';

export interface BestEntry {
  coins: number;
  score: number;
}

export interface LevelStatEntry {
  crystals: number;
  totalCrystals: number;
  score: number;
  secretFound: boolean;
  bestTimeMs: number | null;
  deaths: number;
  bestCombo?: number;
}

export interface StorySeenState {
  prologue: boolean;
  unlocks: Record<CharacterId, boolean>;
  ending: boolean;
}

export interface SaveDataV1 {
  version: 1;
  unlocked: string[];
  best: Record<string, BestEntry>;
}

export interface SaveDataV2 {
  version: 2;
  /** Mirrored v1 array so existing tests & scripts reading `save.unlocked` pass. */
  unlocked: string[];
  /** Mirrored v1 record so existing tests & scripts reading `save.best` pass. */
  best: Record<string, BestEntry>;
  unlockedLevels: string[];
  completedLevels: string[];
  unlockedCharacters: CharacterId[];
  crystalDashUnlocked: boolean;
  levelStats: Record<string, LevelStatEntry>;
  storySeen: StorySeenState;
  settings: GameSettings;
}

export const DEFAULT_UNLOCKED_LEVELS = ['1-1'] as const;
export const DEFAULT_UNLOCKED_CHARACTERS: CharacterId[] = ['arin'];

export function defaultBindings(): KeyBindings {
  return {
    left: 'KeyA',
    right: 'KeyD',
    down: 'KeyS',
    jump: 'Space',
    dash: 'ShiftLeft',
    primary: 'KeyE',
    secondary: 'KeyQ',
    strike: 'KeyF',
  };
}

export function defaultSettings(): GameSettings {
  return {
    masterVolume: 0.8,
    musicVolume: 0.55,
    sfxVolume: 0.75,
    muted: false,
    screenShake: 'full',
    reducedMotion: false,
    colorBlindOutlines: false,
    textSpeed: 'normal',
    hintsEnabled: true,
    aiDialogue: true,
    controlSensitivity: 1,
    stickDeadzone: 0.3,
    cameraSensitivity: 1,
    deathAction: 'ask',
    bindings: defaultBindings(),
  };
}

export function defaultSaveV2(): SaveDataV2 {
  return {
    version: 2,
    unlocked: [...DEFAULT_UNLOCKED_LEVELS],
    best: {},
    unlockedLevels: [...DEFAULT_UNLOCKED_LEVELS],
    completedLevels: [],
    unlockedCharacters: [...DEFAULT_UNLOCKED_CHARACTERS],
    crystalDashUnlocked: false,
    levelStats: {},
    storySeen: {
      prologue: false,
      unlocks: { arin: true, aqua: false, frost: false, ember: false },
      ending: false,
    },
    settings: defaultSettings(),
  };
}

function clampSetting(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function sanitizeBest(rawBest: unknown): Record<string, BestEntry> {
  if (!rawBest || typeof rawBest !== 'object' || Array.isArray(rawBest)) return {};
  const out: Record<string, BestEntry> = {};
  for (const [k, v] of Object.entries(rawBest as Record<string, unknown>)) {
    if (v && typeof v === 'object') {
      const entry = v as Partial<BestEntry>;
      out[k] = {
        coins: typeof entry.coins === 'number' && Number.isFinite(entry.coins) ? entry.coins : 0,
        score: typeof entry.score === 'number' && Number.isFinite(entry.score) ? entry.score : 0,
      };
    }
  }
  return out;
}

/**
 * Migrate v1 or v2 JSON into a normalized SaveDataV2 object.
 * Unknown versions (e.g. version: 99) return defaultSaveV2() per test contract.
 */
export function migrateSaveData(raw: unknown): SaveDataV2 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaultSaveV2();
  const obj = raw as Record<string, unknown>;

  if (obj.version === 1) {
    const unlocked =
      Array.isArray(obj.unlocked) && obj.unlocked.length > 0
        ? [...new Set([...DEFAULT_UNLOCKED_LEVELS, ...obj.unlocked.map(String)])]
        : [...DEFAULT_UNLOCKED_LEVELS];
    const best = sanitizeBest(obj.best);
    const levelStats: Record<string, LevelStatEntry> = {};
    for (const [lvl, b] of Object.entries(best)) {
      levelStats[lvl] = {
        crystals: b.coins,
        totalCrystals: b.coins,
        score: b.score,
        secretFound: false,
        bestTimeMs: null,
        deaths: 0,
      };
    }
    return {
      ...defaultSaveV2(),
      unlocked,
      unlockedLevels: [...unlocked],
      best,
      levelStats,
    };
  }

  if (obj.version === 2) {
    const base = defaultSaveV2();
    const rawLevels: unknown[] = Array.isArray(obj.unlockedLevels)
      ? obj.unlockedLevels
      : Array.isArray(obj.unlocked)
        ? obj.unlocked
        : [];
    const unlockedLevels: string[] =
      rawLevels.length > 0
        ? [...new Set([...DEFAULT_UNLOCKED_LEVELS, ...rawLevels.map((item) => String(item))])]
        : [...DEFAULT_UNLOCKED_LEVELS];

    const completedLevels: string[] = Array.isArray(obj.completedLevels)
      ? [...new Set(obj.completedLevels.map((item) => String(item)))]
      : [];

    const validChars = new Set<string>(CHARACTER_ORDER);
    const unlockedCharacters: CharacterId[] = Array.isArray(obj.unlockedCharacters)
      ? ([
          ...new Set([
            'arin',
            ...(obj.unlockedCharacters as unknown[]).filter(
              (c): c is CharacterId => typeof c === 'string' && validChars.has(c),
            ),
          ]),
        ] as CharacterId[])
      : [...DEFAULT_UNLOCKED_CHARACTERS];

    const best = sanitizeBest(obj.best);
    const levelStats: Record<string, LevelStatEntry> = {};
    if (obj.levelStats && typeof obj.levelStats === 'object' && !Array.isArray(obj.levelStats)) {
      for (const [id, st] of Object.entries(obj.levelStats as Record<string, unknown>)) {
        if (st && typeof st === 'object') {
          const stat = st as Partial<LevelStatEntry>;
          levelStats[id] = {
            crystals: Number(stat.crystals ?? 0),
            totalCrystals: Number(stat.totalCrystals ?? 0),
            score: Number(stat.score ?? 0),
            secretFound: Boolean(stat.secretFound),
            bestTimeMs: typeof stat.bestTimeMs === 'number' ? stat.bestTimeMs : null,
            deaths: Number(stat.deaths ?? 0),
            bestCombo: Number(stat.bestCombo ?? 0),
          };
          if (!best[id]) {
            best[id] = { coins: levelStats[id].crystals, score: levelStats[id].score };
          }
        }
      }
    }

    const rawSettings = (
      obj.settings && typeof obj.settings === 'object' ? obj.settings : {}
    ) as Partial<GameSettings>;
    const settings: GameSettings = {
      ...base.settings,
      ...rawSettings,
      bindings: {
        ...base.settings.bindings,
        ...(rawSettings.bindings ?? {}),
      },
    };
    settings.controlSensitivity = clampSetting(settings.controlSensitivity, 0.5, 2, 1);
    settings.stickDeadzone = clampSetting(settings.stickDeadzone, 0.05, 0.6, 0.3);
    settings.cameraSensitivity = clampSetting(settings.cameraSensitivity, 0.5, 2, 1);
    if (!['ask', 'checkpoint', 'restart'].includes(settings.deathAction)) {
      settings.deathAction = 'ask';
    }

    const rawStory = (
      obj.storySeen && typeof obj.storySeen === 'object' ? obj.storySeen : {}
    ) as Partial<StorySeenState>;
    const storySeen: StorySeenState = {
      prologue: Boolean(rawStory.prologue),
      unlocks: {
        ...base.storySeen.unlocks,
        ...(rawStory.unlocks ?? {}),
      },
      ending: Boolean(rawStory.ending),
    };

    return {
      version: 2,
      unlocked: [...unlockedLevels],
      unlockedLevels,
      completedLevels,
      unlockedCharacters,
      crystalDashUnlocked: Boolean(obj.crystalDashUnlocked),
      best,
      levelStats,
      storySeen,
      settings,
    };
  }

  return defaultSaveV2();
}
