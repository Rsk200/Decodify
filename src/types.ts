/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/** The kinds of tile the level loader understands. */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring';

/** Playable Guardians in Chapter One. */
export type CharacterId = 'arin' | 'aqua' | 'frost' | 'ember';

/** Elemental affinity used by abilities and ElementReactive puzzle objects. */
export type ElementType = 'crystal' | 'water' | 'ice' | 'fire';

/** Damage categories in the hazard table. */
export type HazardSeverity = 'lethal' | 'hit' | 'soft';

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/** Named rectangular zone in tile units used by Pip's Adaptive Hint Director. */
export interface HintZoneDef {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Optional key puzzle object tile coordinate for Tier-3 Pip highlight. */
  targetX?: number;
  targetY?: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  subtitle?: string;
  /** Default Guardian assigned to this stage. Defaults to 'arin'. */
  character?: CharacterId;
  /** Guardian rescued at the end of this stage, if any. */
  unlocksCharacter?: CharacterId;
  /** True on L5 (The King's Inferno) to initialize Umbra boss encounter. */
  isBossLevel?: boolean;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Named puzzle zones for adaptive hints. */
  zones?: HintZoneDef[];
  /** Short line shown when the level starts. */
  hint?: string;
}

export type ThemeName =
  | 'meadow'
  | 'cave'
  | 'dusk'
  | 'forest'
  | 'cavern'
  | 'aqueduct'
  | 'citadel'
  | 'inferno';

/** Theme colours + biome palette accents. */
export interface Theme {
  sky: number;
  skyBottom?: number;
  hillFar: number;
  hillMid?: number;
  hillNear: number;
  cloud: number;
  accent: number;
  tileTop?: number;
  tileFill?: number;
  ambientParticle?: 'leaf' | 'crystal' | 'bubble' | 'snow' | 'ember';
  /** Which hand-built parallax scenery set to draw behind the level. */
  scenery?: SceneryKind;
}

export type SceneryKind = 'forest' | 'cavern' | 'aqueduct' | 'citadel' | 'inferno';

export type ScreenShakeLevel = 'off' | 'low' | 'full';
export type TextSpeedLevel = 'normal' | 'fast' | 'instant';
/** What happens after the hero falls: ask every time, or auto-pick a respawn point. */
export type DeathAction = 'ask' | 'checkpoint' | 'restart';

export interface KeyBindings {
  left: string;
  right: string;
  down: string;
  jump: string;
  dash: string;
  primary: string;
  secondary: string;
  strike: string;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  screenShake: ScreenShakeLevel;
  reducedMotion: boolean;
  colorBlindOutlines: boolean;
  textSpeed: TextSpeedLevel;
  hintsEnabled: boolean;
  aiDialogue: boolean;
  /** Movement responsiveness multiplier (0.5 = floaty, 2.0 = twitchy). */
  controlSensitivity: number;
  /** Gamepad analog stick deadzone (0.05 – 0.6). */
  stickDeadzone: number;
  /** Camera follow speed multiplier (0.5 – 2.0). */
  cameraSensitivity: number;
  /** Behaviour after a death. */
  deathAction: DeathAction;
  bindings: KeyBindings;
}

/** Payloads for the global event bus. */
export interface GameEvents {
  'coins:changed': { coins: number; delta?: number };
  'lives:changed': { lives: number; maxLives?: number; delta?: number };
  'score:changed': { score: number };
  'secret:found': { levelId: string };
  'checkpoint:activated': { index: number; total: number; x: number; y: number };
  'character:changed': { characterId: CharacterId };
  'ability:used': {
    characterId: CharacterId;
    slot: 'primary' | 'secondary' | 'dash';
    cooldownMs: number;
  };
  'ability:fizzle': { x: number; y: number; attempted: ElementType };
  'player:hurt': { lives: number; severity: HazardSeverity };
  'player:died': { levelId: string; zoneId: string; x: number; y: number };
  'hint:show': {
    text: string;
    tier: 1 | 2 | 3;
    fromAi: boolean;
    targetWorld?: { x: number; y: number };
  };
  'hint:hide': Record<string, never>;
  'boss:health': { hp: number; maxHp: number; phase: 1 | 2 | 3; name: string; visible: boolean };
  'combo:changed': { count: number; multiplier: number };
  'boss:intro': { name: string; title: string; line: string };
  'boss:assist': { guardian: CharacterId; cooldownMs: number };
  'dialogue:active': { active: boolean };
  'settings:changed': { settings: GameSettings };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number };
  'game:over': { levelId: string; coins: number; score: number };
  toast: { text: string; accent?: number };
  'tuning:changed': { key: string; value: number };
}

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  coins: number;
  totalCrystals?: number;
  score: number;
  lives: number;
  deaths?: number;
  timeMs?: number;
  secretFound?: boolean;
  unlockedCharacter?: CharacterId;
  victoryEnding?: boolean;
  bestCombo?: number;
}
