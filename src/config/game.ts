/** Global game configuration. Change these and the whole game follows. */

export const GAME = {
  /** Internal render resolution (16:9). Scaled cleanly via Phaser.Scale.FIT. */
  WIDTH: 960,
  HEIGHT: 540,
  /** Size of one tile, in pixels. */
  TILE_SIZE: 32,
  /** Physics steps per second. */
  FPS: 60,
  FONT: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
  DISPLAY_FONT: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
  MONO: 'ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace',
} as const;

/** Draw order. Higher numbers render on top. */
export const DEPTH = {
  background: -100,
  parallaxFar: -80,
  hills: -50,
  clouds: -40,
  parallaxMid: -25,
  waterBg: -5,
  tiles: 0,
  oneway: 1,
  decorBack: 3,
  hazards: 5,
  items: 10,
  platforms: 15,
  enemies: 20,
  npcs: 25,
  player: 30,
  projectiles: 35,
  effects: 40,
  foregroundDecor: 55,
  hud: 100,
  overlay: 200,
  transition: 500,
} as const;

export const SCENES = {
  BOOT: 'Boot',
  PRELOAD: 'Preload',
  STORY_INTRO: 'StoryIntro',
  TITLE: 'Title',
  LEVEL_SELECT: 'LevelSelect',
  SETTINGS: 'Settings',
  GAME: 'Game',
  HUD: 'Hud',
  UNLOCK_SEQUENCE: 'UnlockSequence',
  PAUSE: 'Pause',
  DEATH: 'DeathPrompt',
  RESULT: 'Result',
  ENDING: 'Ending',
  CREDITS: 'Credits',
} as const;

export const SAVE_KEY = 'decodify.save.v1';
export const CORRUPT_SAVE_KEY = 'decodify.save.corrupt.bak';
export const TUNING_KEY = 'decodify.tuning.v1';
/** Progress snapshot taken when Judge Mode turns on, restored when it turns off. */
export const JUDGE_BACKUP_KEY = 'decodify.save.judgeBackup';
