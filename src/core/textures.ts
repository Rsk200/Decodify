import Phaser from 'phaser';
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
export const HERO_FRAME_COUNT = 8;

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

function drawBiomeFill(ctx: Ctx, fillHex: string, seed: number): void {
  ctx.fillStyle = fillHex;
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, 22, 32, 10);
  const rand = seededRandom(seed);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.09)';
    ctx.fillRect(Math.floor(rand() * 26) + 2, Math.floor(rand() * 22) + 6, 4, 3);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawBiomeTop(ctx: Ctx, fillHex: string, topHex: string, rimHex: string, seed: number): void {
  drawBiomeFill(ctx, fillHex, seed);
  ctx.fillStyle = topHex;
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = rimHex;
  ctx.fillRect(0, 0, 32, 3);
  ctx.fillStyle = topHex;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(3 + i * 8, 9, 3, 3);
  }
}

function drawBiomeOneway(ctx: Ctx, bodyHex: string, rimHex: string): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = bodyHex;
  ctx.fillRect(0, 5, 32, 8);
  ctx.fillStyle = rimHex;
  ctx.fillRect(0, 5, 32, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(5, 13, 4, 5);
  ctx.fillRect(23, 13, 4, 5);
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

/* ------------------------------------------------------------------ Guardians (8 frames × 32×32) */

interface GuardianStyle {
  body: string;
  cloak: string;
  accent: string;
  crest: 'hood' | 'fins' | 'horns' | 'flame';
}

const GUARDIAN_STYLES: Record<CharacterId, GuardianStyle> = {
  arin: { body: '#37305e', cloak: '#2596be', accent: '#5ee7ff', crest: 'hood' },
  aqua: { body: '#184e87', cloak: '#2b7fd9', accent: '#7fd8ff', crest: 'fins' },
  frost: { body: '#3b587a', cloak: '#82b7dc', accent: '#e8fbff', crest: 'horns' },
  ember: { body: '#591e24', cloak: '#d94e28', accent: '#ffb347', crest: 'flame' },
};

function drawGuardianSheet(ctx: Ctx, style: GuardianStyle): void {
  for (let index = 0; index < HERO_FRAME_COUNT; index++) {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -5;
    let offB = 2;

    if (isRun) {
      const swing = [0, 3, 0, -3][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -5 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      footA = 24;
      footB = 24;
    } else if (index === 6) {
      offA = -7;
      offB = 4;
    }

    // Boots
    ctx.fillStyle = '#18142b';
    rounded(ctx, ox + 15 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 15 + offB, footB, 6, 4, 2);
    ctx.fill();

    // Cape / Cloak silhouette
    ctx.fillStyle = style.cloak;
    rounded(ctx, ox + 7, 13 + bob, 18, 13, 5);
    ctx.fill();

    // Torso & Head
    ctx.fillStyle = style.body;
    rounded(ctx, ox + 9, 7 + bob, 14, 18, 6);
    ctx.fill();

    // Unique Guardian silhouette crest (§7)
    ctx.fillStyle = style.accent;
    if (style.crest === 'hood') {
      // Arin pointed explorer hood + chest crystal
      ctx.beginPath();
      ctx.moveTo(ox + 9, 9 + bob);
      ctx.lineTo(ox + 16, 3 + bob);
      ctx.lineTo(ox + 23, 9 + bob);
      ctx.closePath();
      ctx.fill();
      diamond(ctx, ox + 16, 19 + bob, 2.5, 3);
      ctx.fill();
    } else if (style.crest === 'fins') {
      // Aqua side hydro-fins & tide crown
      ctx.fillRect(ox + 5, 9 + bob, 4, 5);
      ctx.fillRect(ox + 23, 9 + bob, 4, 5);
      circle(ctx, ox + 16, 6 + bob, 2.5);
      ctx.fill();
    } else if (style.crest === 'horns') {
      // Frost crystalline horns
      ctx.fillRect(ox + 8, 3 + bob, 3, 6);
      ctx.fillRect(ox + 21, 3 + bob, 3, 6);
    } else {
      // Ember blazing plume
      ctx.beginPath();
      ctx.moveTo(ox + 11, 8 + bob);
      ctx.lineTo(ox + 14, 1 + bob);
      ctx.lineTo(ox + 17, 5 + bob);
      ctx.lineTo(ox + 20, 2 + bob);
      ctx.lineTo(ox + 22, 8 + bob);
      ctx.closePath();
      ctx.fill();
    }

    // Eyes
    ctx.fillStyle = hurt ? '#ff5a6e' : '#ffffff';
    circle(ctx, ox + 14, 12.5 + bob, 2.2);
    ctx.fill();
    circle(ctx, ox + 20, 12.5 + bob, 2.2);
    ctx.fill();
    if (!hurt) {
      ctx.fillStyle = '#120f24';
      circle(ctx, ox + 14.7, 12.7 + bob, 1);
      ctx.fill();
      circle(ctx, ox + 20.7, 12.7 + bob, 1);
      ctx.fill();
    }

    // Crisp pixel outline
    ctx.strokeStyle = 'rgba(12, 10, 24, 0.7)';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 7 + bob, 16, 19, 6);
    ctx.stroke();

    ctx.restore();
  }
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

function drawUmbraBossSheet(ctx: Ctx): void {
  // 4 frames × 64×64
  ctx.clearRect(0, 0, 256, 64);
  for (let i = 0; i < 4; i++) {
    const ox = i * 64;
    const hover = i % 2 === 0 ? 0 : -3;
    const coreGlow = i >= 2;

    // Shadow mantle
    ctx.fillStyle = '#1d1230';
    ctx.beginPath();
    ctx.moveTo(ox + 14, 58 + hover);
    ctx.lineTo(ox + 22, 16 + hover);
    ctx.lineTo(ox + 42, 16 + hover);
    ctx.lineTo(ox + 50, 58 + hover);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = coreGlow ? '#ff5a6e' : '#7b52ab';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Iron Dark-King crown
    ctx.fillStyle = '#ffd36b';
    ctx.fillRect(ox + 22, 10 + hover, 20, 6);
    ctx.fillRect(ox + 22, 5 + hover, 4, 6);
    ctx.fillRect(ox + 30, 3 + hover, 4, 8);
    ctx.fillRect(ox + 38, 5 + hover, 4, 6);

    // Glowing eyes
    ctx.fillStyle = '#ff5a6e';
    circle(ctx, ox + 27, 23 + hover, 2.5);
    ctx.fill();
    circle(ctx, ox + 37, 23 + hover, 2.5);
    ctx.fill();

    // Exposed corrupted core
    diamond(ctx, ox + 32, 38 + hover, 6, 8);
    ctx.fillStyle = coreGlow ? '#5ee7ff' : '#53357a';
    ctx.fill();
    if (coreGlow) {
      diamond(ctx, ox + 32, 38 + hover, 3, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }
}

function drawWalker(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#5c3b9c';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#ff5a6e';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ff5a6e';
    circle(ctx, ox + 12, top + 8, 2.6);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 2.6);
    ctx.fill();
    ctx.fillStyle = '#2d1c52';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#4e4487';
  rounded(ctx, 7, 8, 18, 20, 7);
  ctx.fill();
  ctx.strokeStyle = '#ffd36b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd36b';
  circle(ctx, 13, 16, 2.3);
  ctx.fill();
  circle(ctx, 19, 16, 2.3);
  ctx.fill();
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  // Forest / default tiles
  makeCanvas(scene, TEX.tileDirt, 32, 32, (c) => drawBiomeFill(c, '#473127', 7));
  makeCanvas(scene, TEX.tileGrass, 32, 32, (c) => drawBiomeTop(c, '#473127', '#45b56b', '#7be399', 7));
  makeCanvas(scene, TEX.tileOneway, 32, 32, (c) => drawBiomeOneway(c, '#a8703e', '#e3a868'));

  // Cavern tiles
  makeCanvas(scene, 'tile-cavern-fill', 32, 32, (c) => drawBiomeFill(c, '#221d3f', 11));
  makeCanvas(scene, 'tile-cavern-top', 32, 32, (c) => drawBiomeTop(c, '#221d3f', '#485696', '#5ee7ff', 11));
  makeCanvas(scene, 'tile-cavern-oneway', 32, 32, (c) => drawBiomeOneway(c, '#3d4c8c', '#5ee7ff'));

  // Aqueduct tiles
  makeCanvas(scene, 'tile-aqueduct-fill', 32, 32, (c) => drawBiomeFill(c, '#1b354f', 19));
  makeCanvas(scene, 'tile-aqueduct-top', 32, 32, (c) => drawBiomeTop(c, '#1b354f', '#357ca8', '#7fd8ff', 19));
  makeCanvas(scene, 'tile-aqueduct-oneway', 32, 32, (c) => drawBiomeOneway(c, '#2d6891', '#7fd8ff'));

  // Citadel tiles
  makeCanvas(scene, 'tile-citadel-fill', 32, 32, (c) => drawBiomeFill(c, '#2b4263', 23));
  makeCanvas(scene, 'tile-citadel-top', 32, 32, (c) => drawBiomeTop(c, '#2b4263', '#8ccce8', '#e6fbff', 23));
  makeCanvas(scene, 'tile-citadel-oneway', 32, 32, (c) => drawBiomeOneway(c, '#6ba8c9', '#e6fbff'));

  // Inferno tiles
  makeCanvas(scene, 'tile-inferno-fill', 32, 32, (c) => drawBiomeFill(c, '#261219', 31));
  makeCanvas(scene, 'tile-inferno-top', 32, 32, (c) => drawBiomeTop(c, '#261219', '#6e2c33', '#ff7a2f', 31));
  makeCanvas(scene, 'tile-inferno-oneway', 32, 32, (c) => drawBiomeOneway(c, '#7a3329', '#ffb347'));

  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCrystalCoin);
  makeCanvas(scene, TEX.heart, 28, 28, drawHeartCrystal);
  makeCanvas(scene, TEX.secret, 28, 28, drawSecretShard);
  makeCanvas(scene, TEX.checkpointOff, 32, 48, (c) => drawCheckpoint(c, false));
  makeCanvas(scene, TEX.checkpointOn, 32, 48, (c) => drawCheckpoint(c, true));
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);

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
  makeCanvas(scene, 'portrait-arin', 36, 36, (c) => drawPortrait(c, '#1c2642', '#5ee7ff', 'arin'));
  makeCanvas(scene, 'portrait-aqua', 36, 36, (c) => drawPortrait(c, '#142b47', '#3fa9ff', 'aqua'));
  makeCanvas(scene, 'portrait-frost', 36, 36, (c) => drawPortrait(c, '#1b314a', '#bfefff', 'frost'));
  makeCanvas(scene, 'portrait-ember', 36, 36, (c) => drawPortrait(c, '#38171e', '#ff7a2f', 'ember'));
  makeCanvas(scene, 'portrait-lumen', 36, 36, (c) => drawPortrait(c, '#221d3f', '#ffd36b', 'lumen'));
  makeCanvas(scene, 'portrait-umbra', 36, 36, (c) => drawPortrait(c, '#190e26', '#ff5a6e', 'umbra'));
  makeCanvas(scene, 'portrait-pip', 36, 36, (c) => drawPortrait(c, '#182c42', '#5ee7ff', 'pip'));

  // All 4 Guardian sprite strips + default 'hero' alias
  const heroWidth = HERO_FRAME_SIZE * HERO_FRAME_COUNT;
  makeCanvas(scene, TEX.hero, heroWidth, HERO_FRAME_SIZE, (c) => drawGuardianSheet(c, GUARDIAN_STYLES.arin));
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  (['arin', 'aqua', 'frost', 'ember'] as CharacterId[]).forEach((id) => {
    const key = `hero-${id}`;
    makeCanvas(scene, key, heroWidth, HERO_FRAME_SIZE, (c) => drawGuardianSheet(c, GUARDIAN_STYLES[id]));
    addStripFrames(scene, key, HERO_FRAME_COUNT, HERO_FRAME_SIZE);
  });

  addStripFrames(scene, TEX.walker, 2, 32);

  makeCanvas(scene, TEX.umbra, 256, 64, drawUmbraBossSheet);
  addStripFrames(scene, TEX.umbra, 4, 64);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
