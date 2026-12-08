import { TUNING_KEY } from './game';
import { DEFAULT_TUNING } from '@/models/tuning';

/**
 * Every number that decides how the game *feels* lives here.
 *
 * Mutable at runtime so the in-game tuning panel (`~`) edits values live and
 * persists overrides to localStorage.
 */
export const TUNING = { ...DEFAULT_TUNING };

export type TuningKey = keyof typeof TUNING;

export interface TuningMeta {
  label: string;
  step: number;
  min: number;
  max: number;
  note?: string;
}

export const TUNING_META: Record<TuningKey, TuningMeta> = {
  gravity: { label: 'gravity', step: 50, min: 400, max: 4000 },
  maxFall: { label: 'max fall speed', step: 50, min: 200, max: 2000 },
  runAccel: { label: 'run accel', step: 100, min: 200, max: 6000 },
  runDecel: { label: 'run decel', step: 100, min: 200, max: 6000 },
  airAccel: { label: 'air accel', step: 100, min: 200, max: 6000 },
  maxRun: { label: 'max run speed', step: 10, min: 60, max: 600 },
  jumpVelocity: {
    label: 'jump velocity',
    step: 10,
    min: 200,
    max: 1100,
    note: 'higher = taller jump',
  },
  jumpCut: { label: 'jump cut', step: 0.05, min: 0.1, max: 1 },
  apexGravityMult: { label: 'apex gravity mult', step: 0.05, min: 0.2, max: 1 },
  apexThreshold: { label: 'apex window (px/s)', step: 5, min: 0, max: 120 },
  cornerCorrectionPx: { label: 'corner nudge (px)', step: 1, min: 0, max: 14 },
  coyoteMs: { label: 'coyote time (ms)', step: 10, min: 0, max: 300 },
  jumpBufferMs: { label: 'jump buffer (ms)', step: 10, min: 0, max: 300 },
  dashSpeed: { label: 'dash speed', step: 20, min: 200, max: 1100 },
  dashDurationMs: { label: 'dash time (ms)', step: 10, min: 60, max: 350 },
  stompBounce: { label: 'stomp bounce', step: 10, min: 0, max: 900 },
  springVelocity: { label: 'spring power', step: 20, min: 0, max: 1800 },
  hitStopMs: { label: 'hit-stop (ms)', step: 10, min: 0, max: 200 },
  bossHitStopMs: { label: 'boss hit-stop (ms)', step: 10, min: 0, max: 250 },
  invulnMs: { label: 'invuln time (ms)', step: 100, min: 0, max: 4000 },
  respawnInvulnMs: { label: 'respawn invuln (ms)', step: 100, min: 0, max: 3000 },
  knockbackX: { label: 'knockback x', step: 10, min: 0, max: 800 },
  knockbackY: { label: 'knockback y', step: 10, min: 0, max: 800 },
  cameraLerp: { label: 'camera lerp', step: 0.02, min: 0.04, max: 1 },
  cameraLookAheadPx: { label: 'camera look-ahead', step: 4, min: 0, max: 120 },
};

export const TUNING_KEYS = Object.keys(TUNING_META) as TuningKey[];

const DEFAULTS: Record<TuningKey, number> = { ...DEFAULT_TUNING };

export function loadTuningOverrides(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(TUNING_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as Partial<Record<TuningKey, number>>;
    for (const key of TUNING_KEYS) {
      const value = stored[key];
      if (typeof value === 'number' && Number.isFinite(value)) {
        TUNING[key] = value;
      }
    }
  } catch {
    // Corrupt tuning data never blocks boot.
  }
}

export function saveTuningOverrides(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const out: Record<string, number> = {};
    for (const key of TUNING_KEYS) {
      if (TUNING[key] !== DEFAULTS[key]) out[key] = TUNING[key];
    }
    localStorage.setItem(TUNING_KEY, JSON.stringify(out));
  } catch {
    // Ignore storage quota errors.
  }
}

export function resetTuning(): void {
  for (const key of TUNING_KEYS) TUNING[key] = DEFAULTS[key];
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(TUNING_KEY);
  } catch {
    // Ignore.
  }
}
