import type Phaser from 'phaser';
import {
  BIOMES,
  CREATURES,
  CREATURE_SCALE,
  LAYERS,
  LAYER_SIZE,
  PORTRAIT,
  PORTRAITS,
  PROPS,
  PROP_SCALE,
  SPLASH,
  TERRAIN,
  UMBRA_FRAME,
  UMBRA_POSES,
  UMBRA_SPLASH_SCALE,
  type Biome,
  type PropId,
} from '@/art/manifest';
import { ALL_POSES, HERO_FRAME } from '@/art/rig';
import { loadBitmap } from '@/core/bitmapFile';
import { addHdFrame, setLogicalSize } from '@/core/hd';
import type { ThemeName } from '@/types';

/**
 * HD texture pipeline (`src/core/textures.ts`).
 *
 * Every image in `public/art` is painted by the project's own canvas painters (`src/art/*`,
 * baked with `npm run art:bake`). `loadGameArt` queues them in the Preload scene and
 * `registerGameTextures` cuts them into frames measured in logical game pixels.
 */
export const TEX = {
  walker: 'walker',
  wraith: 'wraith',
  sentinel: 'sentinel',
  spitter: 'spitter',
  umbra: 'umbra',
  npc: 'npc-forest',
  pip: 'pip',
  coin: 'coin',
  heart: 'heart-crystal',
  secret: 'secret-shard',
  checkpointOff: 'checkpoint-off',
  checkpointOn: 'checkpoint-on',
  crystalNode: 'crystal-node',
  crystalShrine: 'crystal-shrine',
  waterValve: 'water-valve',
  firepotLit: 'firepot-lit',
  firepotOut: 'firepot-out',
  saw: 'hazard-saw',
  sawFrozen: 'hazard-saw-frozen',
  iceBlock: 'ice-block',
  obsidianWall: 'obsidian-wall',
  brazierOff: 'brazier-off',
  brazierOn: 'brazier-on',
  ashBarrier: 'ash-barrier',
  prison: 'guardian-prison',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  stalactite: 'stalactite',
  platform: 'platform',
  platformVine: 'platform-vine',
  platformRaft: 'platform-raft',
  particle: 'particle',
  glow: 'glow',
  fxShard: 'fx-shard',
  fxLeaf: 'fx-leaf',
  fxStreak: 'fx-streak',
  fxRing: 'fx-ring',
  fxSlash: 'fx-slash',
  fxBolt: 'fx-bolt',
  fxOrb: 'fx-orb',
  lifeFull: 'heart',
  lifeEmpty: 'heart-empty',
} as const;

/** Texture key → baked sheet for each playable look. */
export const HERO_SHEETS = {
  'hero-arin': 'hero-wanderer',
  'hero-arin-shard': 'hero-shardbound',
  'hero-arin-awakened': 'hero-awakened',
  'hero-aqua': 'hero-aqua',
  'hero-frost': 'hero-frost',
  'hero-ember': 'hero-ember',
} as const;

const SPLASHES = {
  'splash-arin': 'splash-wanderer',
  'splash-arin-shard': 'splash-shardbound',
  'splash-arin-awakened': 'splash-awakened',
  'splash-aqua': 'splash-aqua',
  'splash-frost': 'splash-frost',
  'splash-ember': 'splash-ember',
} as const;

const url = (name: string): string => `art/${name}.webp`;

/** Just enough art to dress the loading screen itself. */
export function loadPreloadArt(scene: Phaser.Scene): void {
  loadBitmap(scene, 'hero-arin', url(HERO_SHEETS['hero-arin']));
}

export function loadGameArt(scene: Phaser.Scene): void {
  const load = (key: string, file = key) => {
    if (!scene.textures.exists(key)) loadBitmap(scene, key, url(file));
  };
  for (const [key, file] of Object.entries(HERO_SHEETS)) load(key, file);
  for (const [key, file] of Object.entries(SPLASHES)) load(key, file);
  for (const id of Object.keys(CREATURES)) load(id);
  for (const id of PORTRAITS) load(`portrait-${id}`);
  load('umbra');
  load('splash-umbra');
  load('props-atlas', 'props');
  for (const biome of BIOMES) {
    for (const layer of LAYERS) load(`${biome}-${layer}`);
    load(`${biome}-terrain`);
  }
}

/** Resize a whole-image texture to logical pixels. */
function fit(scene: Phaser.Scene, key: string, w: number, h: number, scale: number): void {
  if (!scene.textures.exists(key)) return;
  setLogicalSize(scene.textures.get(key).get('__BASE'), w, h, scale);
}

export function registerHeroSheet(scene: Phaser.Scene, key: string): void {
  const tex = scene.textures.get(key);
  if (key === '__MISSING' || tex.key === '__MISSING' || tex.has('0')) return;
  const { w, h, cols, scale } = HERO_FRAME;
  ALL_POSES.forEach((_, i) => {
    addHdFrame(tex, i, (i % cols) * w, Math.floor(i / cols) * h, w, h, scale);
  });
}

export function registerGameTextures(scene: Phaser.Scene): void {
  for (const key of Object.keys(HERO_SHEETS)) registerHeroSheet(scene, key);
  for (const key of Object.keys(SPLASHES)) fit(scene, key, SPLASH.w, SPLASH.h, SPLASH.scale);
  for (const id of PORTRAITS) fit(scene, `portrait-${id}`, PORTRAIT.size, PORTRAIT.size, PORTRAIT.scale);
  fit(scene, 'splash-umbra', UMBRA_FRAME.w, UMBRA_FRAME.h, UMBRA_SPLASH_SCALE);

  for (const [id, c] of Object.entries(CREATURES)) {
    const tex = scene.textures.get(id);
    if (tex.key !== id || tex.has('0')) continue;
    for (let i = 0; i < c.frames; i++) addHdFrame(tex, i, i * c.w, 0, c.w, c.h, CREATURE_SCALE);
  }

  const umbra = scene.textures.get('umbra');
  if (umbra.key === 'umbra' && !umbra.has('0')) {
    const { w, h, cols, scale } = UMBRA_FRAME;
    UMBRA_POSES.forEach((_, i) => {
      addHdFrame(umbra, i, (i % cols) * w, Math.floor(i / cols) * h, w, h, scale);
    });
  }

  for (const biome of BIOMES) {
    for (const layer of LAYERS) {
      const { w, h, scale } = LAYER_SIZE[layer];
      fit(scene, `${biome}-${layer}`, w, h, scale);
    }
    registerTerrain(scene, biome);
  }
  registerProps(scene);
}

/** Each prop gets a small texture of its own so `TEX.*` keys work like plain images. */
function registerProps(scene: Phaser.Scene): void {
  if (!scene.textures.exists('props-atlas')) return;
  const atlas = scene.textures.get('props-atlas').getSourceImage() as HTMLImageElement;
  for (const id of Object.keys(PROPS) as PropId[]) {
    if (scene.textures.exists(id)) continue;
    const { x, y, w, h } = PROPS[id];
    const s = PROP_SCALE;
    const tex = scene.textures.createCanvas(id, w * s, h * s);
    if (!tex) continue;
    tex.getContext().drawImage(atlas, x * s, y * s, w * s, h * s, 0, 0, w * s, h * s);
    tex.refresh();
    setLogicalSize(tex.get('__BASE'), w, h, s);
  }
  scene.textures.remove('props-atlas');
}

/** Slice the 256 px macro texture into 32 px cells that line up seamlessly. */
function registerTerrain(scene: Phaser.Scene, biome: Biome): void {
  const tex = scene.textures.get(`${biome}-terrain`);
  if (tex.key === '__MISSING' || tex.has('b0,0')) return;
  const T = TERRAIN;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      addHdFrame(tex, `b${i},${j}`, T.body.x + i * 32, T.body.y + j * 32, 32, 32, T.scale);
    }
    addHdFrame(tex, `c${i}`, T.cap.x + i * 32, T.cap.y, 32, T.cap.h, T.scale);
    addHdFrame(tex, `u${i}`, T.under.x + i * 32, T.under.y, 32, T.under.h, T.scale);
    addHdFrame(tex, `s${i}`, T.side.x, T.side.y + i * 32, T.side.w, 32, T.scale);
  }
  for (let i = 0; i < 3; i++) addHdFrame(tex, `p${i}`, T.plank.x + i * 32, T.plank.y, 32, T.plank.h, T.scale);
}

export function biomeForTheme(theme?: ThemeName): Biome {
  switch (theme) {
    case 'cavern':
    case 'cave':
      return 'cavern';
    case 'aqueduct':
      return 'aqueduct';
    case 'citadel':
      return 'citadel';
    case 'inferno':
    case 'dusk':
      return 'inferno';
    default:
      return 'forest';
  }
}
