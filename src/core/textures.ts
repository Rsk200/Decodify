import Phaser from 'phaser';
import {
  GUARDIAN_FRAME_COUNT,
  drawGuardianPortrait,
  drawGuardianSheet as paintGuardianSheet,
  drawNpcSprite,
  drawTileFill,
  drawTileOneway,
  drawTileTop,
  drawUmbraPortrait,
  drawUmbraSheet,
  drawWalkerSheet,
  type TileBiome,
} from '@/core/pixelArt';
import { seededRandom } from '@/utils/math';
import type { CharacterId, ThemeName } from '@/types';

/**
 * Procedural Pixel-Art Texture Generator (`src/core/textures.ts`).
 *
 * Generates every character spritesheet (4 distinct Guardians + Boss Umbra),
 * portraits, biome tilesets, checkpoints, pickups, and element-reactive puzzle
 * sprites at boot via Canvas 2D — zero external file dependencies, zero 404s,
 * uniform 32×32 pixel grid (§13).
 */

export const TEX = {
  hero: 'hero',
  heroArin: 'hero-arin',
  heroAqua: 'hero-aqua',
  heroFrost: 'hero-frost',
  heroEmber: 'hero-ember',
  walker: 'walker',
  spitter: 'enemy-spitter',
  umbra: 'boss-umbra',
  npc: 'npc',
  pip: 'pip',
  coin: 'coin',
  heart: 'heart-crystal',
  secret: 'secret-shard',
  checkpointOff: 'checkpoint-off',
  checkpointOn: 'checkpoint-on',
  crystalNode: 'crystal-node',
  crystalShrine: 'crystal-shrine',
  waterValve: 'water-valve',
  waterWheel: 'water-wheel',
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
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
} as const;

export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = GUARDIAN_FRAME_COUNT;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

function diamond(ctx: Ctx, cx: number, cy: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
}

/* ------------------------------------------------------------------ biome tiles */

export function tileKeysForTheme(theme?: ThemeName): { top: string; fill: string; oneway: string } {
  switch (theme) {
    case 'cavern':
    case 'cave':
      return { top: 'tile-cavern-top', fill: 'tile-cavern-fill', oneway: 'tile-cavern-oneway' };
    case 'aqueduct':
      return { top: 'tile-aqueduct-top', fill: 'tile-aqueduct-fill', oneway: 'tile-aqueduct-oneway' };
    case 'citadel':
      return { top: 'tile-citadel-top', fill: 'tile-citadel-fill', oneway: 'tile-citadel-oneway' };
    case 'inferno':
      return { top: 'tile-inferno-top', fill: 'tile-inferno-fill', oneway: 'tile-inferno-oneway' };
    default:
      return { top: TEX.tileGrass, fill: TEX.tileDirt, oneway: TEX.tileOneway };
  }
}

/* ------------------------------------------------------------------ hazards & props */

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#2d243b';
  ctx.fillRect(2, 26, 28, 5);
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillStyle = '#ff5a6e';
    ctx.strokeStyle = '#fff0f3';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 10);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#383059';
  ctx.fillRect(3, 27, 26, 5);
  ctx.strokeStyle = '#ffd36b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 22);
  ctx.lineTo(9, 18);
  ctx.lineTo(23, 15);
  ctx.stroke();
  ctx.fillStyle = '#5ee7ff';
  rounded(ctx, 4, 10, 24, 6, 3);
  ctx.fill();
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#3b3266';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#5ee7ff';
  ctx.fillRect(4, 3, 88, 3);
  ctx.fillStyle = '#ffd36b';
  [12, 48, 84].forEach((x) => {
    diamond(ctx, x, 11, 3, 3);
    ctx.fill();
  });
}

function drawCrystalCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  diamond(ctx, 12, 12, 8, 10);
  ctx.fillStyle = '#2499c7';
  ctx.fill();
  diamond(ctx, 12, 12, 6, 8);
  ctx.fillStyle = '#5ee7ff';
  ctx.fill();
  diamond(ctx, 10, 9, 2.5, 3.5);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function drawHeartCrystal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 28);
  ctx.fillStyle = '#ff5a6e';
  ctx.beginPath();
  ctx.moveTo(14, 24);
  ctx.lineTo(4, 13);
  ctx.arc(9, 9, 5, Math.PI, 0);
  ctx.arc(19, 9, 5, Math.PI, 0);
  ctx.lineTo(24, 13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd36b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffe3e8';
  circle(ctx, 10, 9, 2);
  ctx.fill();
}

function drawSecretShard(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 28);
  diamond(ctx, 14, 14, 10, 12);
  ctx.fillStyle = '#ffd36b';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  diamond(ctx, 14, 14, 5, 7);
  ctx.fillStyle = '#5ee7ff';
  ctx.fill();
}

function drawCheckpoint(ctx: Ctx, lit: boolean): void {
  ctx.clearRect(0, 0, 32, 48);
  ctx.fillStyle = '#2e2752';
  ctx.fillRect(6, 40, 20, 8);
  ctx.fillStyle = '#473e78';
  ctx.fillRect(10, 24, 12, 16);
  diamond(ctx, 16, 14, 7, 10);
  ctx.fillStyle = lit ? '#5ee7ff' : '#524b75';
  ctx.fill();
  ctx.strokeStyle = lit ? '#ffffff' : '#2e2752';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (lit) {
    diamond(ctx, 16, 14, 3, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // Crystal obelisk portal
  ctx.fillStyle = '#2d2654';
  ctx.fillRect(8, 82, 16, 14);
  ctx.fillStyle = '#4c4480';
  ctx.fillRect(11, 26, 10, 56);
  diamond(ctx, 16, 16, 10, 14);
  ctx.fillStyle = '#5ee7ff';
  ctx.fill();
  ctx.strokeStyle = '#ffd36b';
  ctx.lineWidth = 2;
  ctx.stroke();
  diamond(ctx, 16, 16, 4, 7);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function drawPortrait(ctx: Ctx, bg: string, accent: string, label: 'arin' | 'aqua' | 'frost' | 'ember' | 'lumen' | 'umbra' | 'pip'): void {
  ctx.clearRect(0, 0, 36, 36);
  ctx.fillStyle = bg;
  rounded(ctx, 1, 1, 34, 34, 6);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (label === 'lumen') {
    // Owl spirit storyteller
    ctx.fillStyle = '#d9d2ff';
    circle(ctx, 18, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd36b';
    circle(ctx, 14, 18, 3);
    ctx.fill();
    circle(ctx, 22, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#ff9f43';
    diamond(ctx, 18, 22, 2, 3);
    ctx.fill();
    return;
  }
  if (label === 'umbra') {
    ctx.fillStyle = '#1b112c';
    circle(ctx, 18, 20, 11);
    ctx.fill();
    ctx.fillStyle = '#ff5a6e';
    ctx.fillRect(10, 7, 3, 6);
    ctx.fillRect(17, 5, 3, 8);
    ctx.fillRect(23, 7, 3, 6);
    circle(ctx, 14, 19, 2.2);
    ctx.fill();
    circle(ctx, 22, 19, 2.2);
    ctx.fill();
    return;
  }
  if (label === 'pip') {
    diamond(ctx, 18, 18, 8, 11);
    ctx.fillStyle = '#5ee7ff';
    ctx.fill();
    diamond(ctx, 18, 18, 4, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    return;
  }

  ctx.fillStyle = accent;
  circle(ctx, 18, 18, 10);
  ctx.fill();
  ctx.fillStyle = '#141228';
  circle(ctx, 15, 17, 2);
  ctx.fill();
  circle(ctx, 22, 17, 2);
  ctx.fill();
}

/* ------------------------------------------------------------------- entry */

const PORTRAIT_BG: Record<CharacterId, string> = {
  arin: '#1c2f52',
  aqua: '#16365a',
  frost: '#26405e',
  ember: '#4a1c22',
};
const PORTRAIT_ACCENT: Record<CharacterId, string> = {
  arin: '#5ee7ff',
  aqua: '#3fa9ff',
  frost: '#bfefff',
  ember: '#ff7a2f',
};

export function createGameTextures(scene: Phaser.Scene): void {
  // Biome tiles (hand-pixelled per world)
  const tileSets: Array<[TileBiome, string, string, string, number]> = [
    ['forest', TEX.tileGrass, TEX.tileDirt, TEX.tileOneway, 7],
    ['cavern', 'tile-cavern-top', 'tile-cavern-fill', 'tile-cavern-oneway', 11],
    ['aqueduct', 'tile-aqueduct-top', 'tile-aqueduct-fill', 'tile-aqueduct-oneway', 19],
    ['citadel', 'tile-citadel-top', 'tile-citadel-fill', 'tile-citadel-oneway', 23],
    ['inferno', 'tile-inferno-top', 'tile-inferno-fill', 'tile-inferno-oneway', 31],
  ];
  for (const [biome, top, fillKey, oneway, seed] of tileSets) {
    makeCanvas(scene, fillKey, 32, 32, (c) => drawTileFill(c, biome, seed));
    makeCanvas(scene, top, 32, 32, (c) => drawTileTop(c, biome, seed));
    makeCanvas(scene, oneway, 32, 32, (c) => drawTileOneway(c, biome));
  }

  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCrystalCoin);
  makeCanvas(scene, TEX.heart, 28, 28, drawHeartCrystal);
  makeCanvas(scene, TEX.secret, 28, 28, drawSecretShard);
  makeCanvas(scene, TEX.checkpointOff, 32, 48, (c) => drawCheckpoint(c, false));
  makeCanvas(scene, TEX.checkpointOn, 32, 48, (c) => drawCheckpoint(c, true));
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpcSprite);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalkerSheet);

  // Pip companion sprite
  makeCanvas(scene, TEX.pip, 20, 20, (c) => {
    diamond(c, 10, 10, 6, 8);
    c.fillStyle = '#5ee7ff';
    c.fill();
    diamond(c, 10, 10, 3, 4);
    c.fillStyle = '#ffffff';
    c.fill();
  });

  // Element-reactive puzzle props (colour & shape coded per §5.3)
  makeCanvas(scene, TEX.crystalNode, 28, 28, (c) => {
    diamond(c, 14, 14, 9, 11);
    c.fillStyle = '#5ee7ff';
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.stroke();
  });

  makeCanvas(scene, TEX.crystalShrine, 32, 48, (c) => {
    c.fillStyle = '#2d2654';
    c.fillRect(4, 38, 24, 10);
    diamond(c, 16, 20, 10, 14);
    c.fillStyle = '#5ee7ff';
    c.fill();
    c.strokeStyle = '#ffd36b';
    c.lineWidth = 2;
    c.stroke();
  });

  makeCanvas(scene, TEX.waterValve, 32, 32, (c) => {
    circle(c, 16, 16, 12);
    c.fillStyle = '#1c4a73';
    c.fill();
    c.strokeStyle = '#3fa9ff';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#7fd8ff';
    c.fillRect(14, 6, 4, 20);
    c.fillRect(6, 14, 20, 4);
  });

  makeCanvas(scene, TEX.firepotLit, 32, 32, (c) => {
    c.fillStyle = '#3d2430';
    c.fillRect(6, 20, 20, 10);
    c.fillStyle = '#ff5a6e';
    c.beginPath();
    c.moveTo(8, 20);
    c.lineTo(16, 4);
    c.lineTo(24, 20);
    c.closePath();
    c.fill();
  });

  makeCanvas(scene, TEX.firepotOut, 32, 32, (c) => {
    c.fillStyle = '#2b3d54';
    c.fillRect(6, 20, 20, 10);
    c.strokeStyle = '#3fa9ff';
    c.strokeRect(6, 20, 20, 10);
  });

  makeCanvas(scene, TEX.saw, 32, 32, (c) => {
    circle(c, 16, 16, 13);
    c.fillStyle = '#ff5a6e';
    c.fill();
    circle(c, 16, 16, 9);
    c.fillStyle = '#c8d6e5';
    c.fill();
    circle(c, 16, 16, 4);
    c.fillStyle = '#221d3f';
    c.fill();
  });

  makeCanvas(scene, TEX.sawFrozen, 32, 32, (c) => {
    c.fillStyle = 'rgba(191, 239, 255, 0.92)';
    rounded(c, 1, 1, 30, 30, 5);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.stroke();
  });

  makeCanvas(scene, TEX.iceBlock, 32, 24, (c) => {
    c.fillStyle = '#bfefff';
    rounded(c, 1, 1, 30, 22, 4);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.stroke();
  });

  makeCanvas(scene, TEX.obsidianWall, 32, 64, (c) => {
    c.fillStyle = '#241426';
    c.fillRect(0, 0, 32, 64);
    c.strokeStyle = '#ff7a2f';
    c.lineWidth = 2;
    c.strokeRect(1, 1, 30, 62);
    c.beginPath();
    c.moveTo(6, 8);
    c.lineTo(22, 28);
    c.lineTo(10, 48);
    c.lineTo(26, 58);
    c.stroke();
  });

  makeCanvas(scene, TEX.brazierOff, 32, 32, (c) => {
    c.fillStyle = '#3b242c';
    c.fillRect(6, 18, 20, 12);
    c.strokeStyle = '#ff7a2f';
    c.strokeRect(6, 18, 20, 12);
  });

  makeCanvas(scene, TEX.brazierOn, 32, 32, (c) => {
    c.fillStyle = '#3b242c';
    c.fillRect(6, 18, 20, 12);
    c.fillStyle = '#ff7a2f';
    c.beginPath();
    c.moveTo(8, 18);
    c.lineTo(16, 4);
    c.lineTo(24, 18);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffd36b';
    circle(c, 16, 14, 3.5);
    c.fill();
  });

  makeCanvas(scene, TEX.ashBarrier, 24, 64, (c) => {
    c.fillStyle = '#4f2822';
    c.fillRect(0, 0, 24, 64);
    c.strokeStyle = '#ffb347';
    c.lineWidth = 1.5;
    c.strokeRect(1, 1, 22, 62);
  });

  makeCanvas(scene, TEX.prison, 48, 56, (c) => {
    diamond(c, 24, 28, 20, 25);
    c.fillStyle = 'rgba(94, 231, 255, 0.36)';
    c.fill();
    c.strokeStyle = '#5ee7ff';
    c.lineWidth = 2.5;
    c.stroke();
  });

  makeCanvas(scene, TEX.spitter, 32, 32, (c) => {
    c.fillStyle = '#2d6891';
    circle(c, 16, 17, 11);
    c.fill();
    c.strokeStyle = '#ff5a6e';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = '#ffd36b';
    circle(c, 11, 14, 2.5);
    c.fill();
  });

  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  // Portraits
  makeCanvas(scene, 'portrait-lumen', 36, 36, (c) => drawPortrait(c, '#221d3f', '#ffd36b', 'lumen'));
  makeCanvas(scene, 'portrait-pip', 36, 36, (c) => drawPortrait(c, '#182c42', '#5ee7ff', 'pip'));

  // All 4 Guardian sprite strips + default 'hero' alias
  const heroWidth = HERO_FRAME_SIZE * HERO_FRAME_COUNT;
  makeCanvas(scene, TEX.hero, heroWidth, HERO_FRAME_SIZE, (c) => paintGuardianSheet(c, 'arin'));
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  (['arin', 'aqua', 'frost', 'ember'] as CharacterId[]).forEach((id) => {
    const key = `hero-${id}`;
    makeCanvas(scene, key, heroWidth, HERO_FRAME_SIZE, (c) => paintGuardianSheet(c, id));
    addStripFrames(scene, key, HERO_FRAME_COUNT, HERO_FRAME_SIZE);
    const sheet = scene.textures.get(key).getSourceImage() as CanvasImageSource;
    makeCanvas(scene, `portrait-${id}`, 36, 36, (c) =>
      drawGuardianPortrait(c, sheet, PORTRAIT_BG[id], PORTRAIT_ACCENT[id]),
    );
  });

  addStripFrames(scene, TEX.walker, 2, 32);

  makeCanvas(scene, TEX.umbra, 256, 64, drawUmbraSheet);
  addStripFrames(scene, TEX.umbra, 4, 64);
  const umbraSheet = scene.textures.get(TEX.umbra).getSourceImage() as CanvasImageSource;
  makeCanvas(scene, 'portrait-umbra', 36, 36, (c) => drawUmbraPortrait(c, umbraSheet));
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
