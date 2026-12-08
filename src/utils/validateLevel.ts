import { EMPTY_CHARS, TILE_KINDS, kindForChar } from '../data/legend';
import { getCharacter } from '../models/characters';
import { MAX_CHECKPOINTS_PER_LEVEL } from '../models/checkpointModel';
import { DEFAULT_TUNING } from '../models/tuning';
import type { LevelDef, SpawnSpec, TileKind } from '../types';

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

const MAX_SIZE = 400;

/** Object types that provide horizontal traversal across map tile gaps. */
const BRIDGING_OBJECT_TYPES = new Set([
  'platform.moving',
  'platform.crumbling',
  'platform.floating',
  'crystal.bridge',
  'crystal.node',
  'water.volume',
  'waterfall.freezable',
  'hazard.saw',
  'lava.crust',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Compute conservative maximum horizontal gap (in tiles) clearable by the level's Guardian
 * from real physics tuning values (§12.1).
 */
export function computeMaxReachableGapTiles(level: Partial<LevelDef>): number {
  const tileSize = level.tileSize ?? 32;
  const hero = getCharacter(level.character);
  const g = DEFAULT_TUNING.gravity * hero.movement.gravityScale;
  const airTimeSec = (2 * hero.movement.jumpVel) / g + 0.16; // includes coyote + apex hang margin
  let maxPx = hero.movement.runSpeed * airTimeSec;

  // Dash / Ice Block / Glide traversal bonus for Guardians with aerial mobility
  const hasAerialAbility = hero.abilities.some(
    (a) => a.slot === 'dash' || a.id === 'ice-block',
  );
  if (hasAerialAbility) {
    maxPx += (DEFAULT_TUNING.dashSpeed * DEFAULT_TUNING.dashDurationMs) / 1000 + 64;
  }

  // Add 1.5-tile body width ledge tolerance
  return Math.max(6, Math.ceil(maxPx / tileSize) + 2);
}

/**
 * Structural + gameplay-safety validation for a level, shared by `npm run validate`
 * and unit tests (§10.3, §12.1, §19).
 */
export function validateLevel(raw: unknown, source = '<level>'): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fail = (message: string) => errors.push(`${source}: ${message}`);
  const warn = (message: string) => warnings.push(`${source}: ${message}`);

  if (!isRecord(raw)) {
    fail('level must be an object');
    return { errors, warnings };
  }

  const level = raw as Partial<LevelDef>;

  if (typeof level.id !== 'string' || level.id.trim() === '') {
    fail('`id` must be a non-empty string');
  }
  if (typeof level.name !== 'string' || level.name.trim() === '') {
    fail('`name` must be a non-empty string');
  }
  if (!isFiniteNumber(level.world)) {
    fail('`world` must be a number');
  }
  if (level.tileSize !== undefined && (!isFiniteNumber(level.tileSize) || level.tileSize <= 0)) {
    fail('`tileSize` must be a positive number when provided');
  }

  // ---- map -------------------------------------------------------------
  if (!Array.isArray(level.map) || level.map.length === 0) {
    fail('`map` must be a non-empty array of strings');
    return { errors, warnings };
  }

  const rows = level.map;
  if (rows.some((row) => typeof row !== 'string')) {
    fail('every entry in `map` must be a string');
    return { errors, warnings };
  }

  const width = rows[0].length;
  const height = rows.length;
  if (width === 0) fail('`map` rows must not be empty');
  if (width > MAX_SIZE || height > MAX_SIZE) fail(`\`map\` is too large (max ${MAX_SIZE})`);
  rows.forEach((row, y) => {
    if (row.length !== width) {
      fail(`map row ${y} is ${row.length} chars, expected ${width} (all rows must match)`);
    }
  });

  // ---- legend ----------------------------------------------------------
  if (!isRecord(level.legend)) {
    fail('`legend` must be an object mapping characters to tile kinds');
  } else {
    for (const [char, kind] of Object.entries(level.legend)) {
      if (char.length !== 1) fail(`legend key "${char}" must be a single character`);
      if (!TILE_KINDS.includes(kind as TileKind)) {
        fail(`legend "${char}" has unknown tile kind "${String(kind)}"`);
      }
    }
  }

  if (!isRecord(level.legend) || !isRecord(level.playerStart)) {
    return { errors, warnings };
  }

  // ---- unknown characters in the map -----------------------------------
  const allowed = new Set([...EMPTY_CHARS, ...Object.keys(level.legend)]);
  const unknown = new Set<string>();
  for (const row of rows) {
    for (const char of row) {
      if (!allowed.has(char)) unknown.add(char);
    }
  }
  unknown.forEach((char) => fail(`map uses "${char}" but the legend does not define it`));

  const kindAt = (tx: number, ty: number): TileKind | null => {
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) return null;
    const ch = rows[ty]?.[tx] ?? '.';
    return kindForChar(level as LevelDef, ch);
  };

  // ---- spawn -----------------------------------------------------------
  const start = level.playerStart as { x: number; y: number };
  if (!isFiniteNumber(start.x) || !isFiniteNumber(start.y)) {
    fail('`playerStart.x/y` must be numbers');
  } else if (start.x < 0 || start.y < 0 || start.x >= width || start.y >= height) {
    fail('`playerStart` is outside the map');
  } else {
    const startKind = kindAt(Math.floor(start.x), Math.floor(start.y));
    if (startKind === 'solid') {
      fail('`playerStart` is inside a solid tile');
    }
  }

  // ---- objects, checkpoints, & reachability ----------------------------
  const objects = level.objects ?? [];
  if (!Array.isArray(objects)) {
    fail('`objects` must be an array when provided');
  } else {
    const goals: SpawnSpec[] = [];
    const checkpoints: SpawnSpec[] = [];
    const bridgedCols = new Set<number>();

    objects.forEach((object, index) => {
      if (!isRecord(object)) {
        fail(`objects[${index}] must be an object`);
        return;
      }
      if (typeof object.type !== 'string' || object.type.trim() === '') {
        fail(`objects[${index}] needs a string \`type\``);
        return;
      }
      if (!isFiniteNumber(object.x) || !isFiniteNumber(object.y)) {
        fail(`objects[${index}] (${object.type}) needs numeric \`x\` and \`y\``);
        return;
      }
      if (object.x < 0 || object.y < 0 || object.x >= width || object.y >= height) {
        warn(`objects[${index}] (${object.type}) is outside the map`);
      }
      if (object.type === 'goal') goals.push(object as SpawnSpec);
      if (object.type === 'checkpoint.shrine') checkpoints.push(object as SpawnSpec);

      if (BRIDGING_OBJECT_TYPES.has(object.type)) {
        const halfSpan = Math.ceil(
          Number(object.widthTiles ?? (object.dx ? Number(object.dx) + 3 : 3)) / 2,
        );
        const cx = Math.round(object.x);
        for (let col = cx - halfSpan - 1; col <= cx + halfSpan + 1; col++) {
          bridgedCols.add(col);
        }
      }
    });

    if (goals.length === 0) {
      fail('level has no `goal` object — it can never be completed');
    } else if (goals.length > 1) {
      warn(`level has ${goals.length} goals; only the first one matters`);
    }

    // §10.3: Enforce <= 3 checkpoints and safe respawn tiles
    if (checkpoints.length > MAX_CHECKPOINTS_PER_LEVEL) {
      fail(
        `level has ${checkpoints.length} checkpoints; maximum allowed is ${MAX_CHECKPOINTS_PER_LEVEL}`,
      );
    }
    checkpoints.forEach((cp, idx) => {
      const cx = Math.floor(cp.x);
      const cy = Math.floor(cp.y);
      const here = kindAt(cx, cy);
      const below = kindAt(cx, cy + 1);
      if (here === 'solid' || here === 'spike') {
        fail(`checkpoint[${idx}] at (${cx},${cy}) is inside a solid or spike tile`);
      }
      if (below !== 'solid' && below !== 'oneway') {
        fail(`checkpoint[${idx}] at (${cx},${cy}) has no solid ground directly beneath it`);
      }
      if (kindAt(cx - 1, cy) === 'spike' || kindAt(cx + 1, cy) === 'spike') {
        fail(`checkpoint[${idx}] at (${cx},${cy}) is directly adjacent to spikes`);
      }
    });

    // §12.1: Horizontal gap reachability check between playerStart and first goal
    if (errors.length === 0 && goals.length > 0) {
      const minX = Math.max(0, Math.min(Math.floor(start.x), Math.floor(goals[0].x)));
      const maxX = Math.min(width - 1, Math.max(Math.floor(start.x), Math.floor(goals[0].x)));
      const maxGap = computeMaxReachableGapTiles(level);

      let currentGap = 0;
      let gapStart = minX;

      for (let col = minX; col <= maxX; col++) {
        let hasFooting = bridgedCols.has(col);
        if (!hasFooting) {
          for (let row = 0; row < height; row++) {
            const k = kindAt(col, row);
            if (k === 'solid' || k === 'oneway' || k === 'spring') {
              // Ignore ceiling-only roof tiles (rows 0..1) when checking floor footing
              if (row >= 2 || height <= 5) {
                hasFooting = true;
                break;
              }
            }
          }
        }

        if (!hasFooting) {
          if (currentGap === 0) gapStart = col;
          currentGap += 1;
          if (currentGap > maxGap) {
            fail(
              `unreachable horizontal gap of ${currentGap}+ tiles starting at column ${gapStart} (max reachable: ${maxGap})`,
            );
            break;
          }
        } else {
          currentGap = 0;
        }
      }
    }
  }

  return { errors, warnings };
}

/** Throws if a level is invalid. Convenient at runtime and in tests. */
export function assertValidLevel(raw: unknown, source = '<level>'): void {
  const { errors } = validateLevel(raw, source);
  if (errors.length > 0) {
    throw new Error(`Invalid level:\n${errors.join('\n')}`);
  }
}
