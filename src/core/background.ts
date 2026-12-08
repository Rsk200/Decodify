import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';
import { seededRandom } from '@/utils/math';
import type { SceneryKind, Theme } from '@/types';

type Rand = () => number;
type G = Phaser.GameObjects.Graphics;

interface Ctx {
  scene: Phaser.Scene;
  theme: Theme;
  worldWidth: number;
  reduced: boolean;
  rand: Rand;
}

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

/**
 * Biome Parallax Scenery (§12.2 & §13).
 *
 * Each world gets its own hand-built, multi-layer silhouette set:
 *  - forest   : moonlit pines, rolling hills, puffy clouds, ground mist
 *  - cavern   : stalactites, glowing crystal clusters, rock pillars (no sky)
 *  - aqueduct : sunken colonnade arches, waterfalls, god-rays, water glow
 *  - citadel  : aurora ribbons, ice-castle spires, snow-capped peaks
 *  - inferno  : blood sun, erupting volcanoes, jagged crags, lava glow
 *
 * Respects `save.settings.reducedMotion` (flatter parallax, no looping ambient tweens)
 * and keeps ambient particles strictly bounded (< 45 on screen).
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  worldWidth: number,
  options: { vignette?: boolean } = {},
): void {
  const ctx: Ctx = {
    scene,
    theme,
    worldWidth: Math.max(worldWidth, W),
    reduced: save.settings.reducedMotion,
    rand: seededRandom(42),
  };
  const kind: SceneryKind = theme.scenery ?? 'forest';

  drawSky(ctx, kind);

  switch (kind) {
    case 'cavern':
      drawCavern(ctx);
      break;
    case 'aqueduct':
      drawAqueduct(ctx);
      break;
    case 'citadel':
      drawCitadel(ctx);
      break;
    case 'inferno':
      drawInferno(ctx);
      break;
    default:
      drawForest(ctx);
  }

  addAmbientParticles(ctx);
  if (options.vignette) drawVignette(scene);
}

/* ------------------------------------------------------------ helpers */

/** Width a layer must cover for a given scroll factor (plus margin). */
function spanFor(ctx: Ctx, factor: number): number {
  return (ctx.worldWidth - W) * factor + W + 260;
}

function layer(ctx: Ctx, depth: number, factor: number): G {
  const f = ctx.reduced ? factor * 0.35 : factor;
  return ctx.scene.add.graphics().setDepth(depth).setScrollFactor(f, 0);
}

function shade(color: number, amount: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const t = amount < 0 ? 0 : 255;
  const p = Math.abs(amount);
  return Phaser.Display.Color.GetColor(
    Math.round((t - c.red) * p + c.red),
    Math.round((t - c.green) * p + c.green),
    Math.round((t - c.blue) * p + c.blue),
  );
}

/** Linear blend of two colours (t = 0 → a, t = 1 → b). */
function mix(a: number, b: number, t: number): number {
  const ca = Phaser.Display.Color.IntegerToColor(a);
  const cb = Phaser.Display.Color.IntegerToColor(b);
  return Phaser.Display.Color.GetColor(
    Math.round(ca.red + (cb.red - ca.red) * t),
    Math.round(ca.green + (cb.green - ca.green) * t),
    Math.round(ca.blue + (cb.blue - ca.blue) * t),
  );
}

function pulse(ctx: Ctx, target: Phaser.GameObjects.GameObject, alpha: number, ms: number): void {
  if (ctx.reduced) return;
  ctx.scene.tweens.add({
    targets: target,
    alpha,
    duration: ms,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
    delay: Math.floor(ctx.rand() * ms),
  });
}

/** Opaque puffy cloud; set transparency on the whole layer so overlaps don't show seams. */
function puffyCloud(g: G, x: number, y: number, w: number, color: number): void {
  const h = w * 0.32;
  g.fillStyle(shade(color, -0.3), 1);
  g.fillEllipse(x + 4, y + h * 0.34, w, h * 0.7);
  g.fillStyle(color, 1);
  g.fillCircle(x - w * 0.25, y, h * 0.55);
  g.fillCircle(x + w * 0.02, y - h * 0.3, h * 0.75);
  g.fillCircle(x + w * 0.28, y + h * 0.02, h * 0.5);
  g.fillEllipse(x, y + h * 0.2, w * 0.95, h * 0.8);
  g.fillStyle(shade(color, 0.12), 1);
  g.fillEllipse(x - w * 0.02, y - h * 0.62, h * 0.9, h * 0.26);
}

function pine(g: G, x: number, baseY: number, h: number, color: number, highlight?: number): void {
  const w = h * 0.42;
  g.fillStyle(shade(color, -0.25), 1);
  g.fillRect(x - w * 0.06, baseY - h * 0.18, w * 0.12, h * 0.2);
  for (let i = 0; i < 3; i++) {
    const tierTop = baseY - h + i * h * 0.24;
    const tierW = w * (0.55 + i * 0.25);
    g.fillStyle(color, 1);
    g.fillTriangle(x, tierTop, x - tierW / 2, tierTop + h * 0.42, x + tierW / 2, tierTop + h * 0.42);
    if (highlight !== undefined) {
      g.fillStyle(highlight, 0.35);
      g.fillTriangle(x, tierTop, x - tierW * 0.12, tierTop + h * 0.2, x + tierW * 0.02, tierTop + h * 0.2);
    }
  }
}

function moon(ctx: Ctx, x: number, y: number, r: number, color: number, core: number): void {
  const g = ctx.scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
  for (let i = 6; i >= 1; i--) {
    g.fillStyle(color, 0.03);
    g.fillCircle(x, y, r + i * 15);
  }
  g.fillStyle(core, 0.95);
  g.fillCircle(x, y, r);
  g.fillStyle(0xffffff, 0.35);
  g.fillCircle(x - r * 0.25, y - r * 0.25, r * 0.55);
  g.fillStyle(shade(core, -0.18), 0.5);
  g.fillCircle(x + r * 0.32, y + r * 0.1, r * 0.18);
  g.fillCircle(x - r * 0.1, y + r * 0.42, r * 0.12);
  pulse(ctx, g, 0.82, 2800);
}

function stars(ctx: Ctx, count: number, maxY: number): void {
  const r = seededRandom(7);
  const g = ctx.scene.add.graphics().setScrollFactor(0.02, 0).setDepth(DEPTH.background);
  for (let i = 0; i < count; i++) {
    g.fillStyle(0xffffff, 0.12 + r() * 0.45);
    g.fillCircle(r() * (W + 40), r() * maxY, r() > 0.88 ? 1.5 : 0.8);
  }
  if (ctx.reduced) return;
  for (let i = 0; i < 8; i++) {
    const tw = ctx.scene.add
      .image(40 + r() * (W - 80), 16 + r() * maxY * 0.8, TEX.particle)
      .setScrollFactor(0)
      .setDepth(DEPTH.background)
      .setTint(i % 2 ? 0xffffff : ctx.theme.accent)
      .setScale(0.3)
      .setAlpha(0.15);
    ctx.scene.tweens.add({
      targets: tw,
      alpha: 0.95,
      scale: 0.6,
      duration: 900 + r() * 1300,
      delay: r() * 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}

function lightRays(ctx: Ctx, color: number, alpha: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const ray = ctx.scene.add
      .rectangle(120 + i * (W / count), H / 2 - 40, 34 + (i % 3) * 22, H + 160, color, alpha)
      .setAngle(-16)
      .setScrollFactor(0.05, 0)
      .setDepth(DEPTH.background);
    pulse(ctx, ray, alpha * 0.25, 2600 + i * 500);
  }
}

function groundMist(ctx: Ctx, color: number, alpha: number, depth = DEPTH.parallaxMid + 1): void {
  const g = ctx.scene.add.graphics().setScrollFactor(0).setDepth(depth);
  g.fillGradientStyle(color, color, color, color, 0, 0, alpha, alpha);
  g.fillRect(0, H - 170, W, 170);
}

/* ---------------------------------------------------------------- sky */

function drawSky(ctx: Ctx, kind: SceneryKind): void {
  const { theme } = ctx;
  const g = ctx.scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
  const top = shade(theme.sky, -0.25);
  const bottom = theme.skyBottom ?? theme.sky;
  g.fillGradientStyle(top, top, theme.sky, theme.sky, 1);
  g.fillRect(0, 0, W, H * 0.45);
  g.fillGradientStyle(theme.sky, theme.sky, bottom, bottom, 1);
  g.fillRect(0, H * 0.45, W, H * 0.55);
  // Horizon glow
  if (kind !== 'cavern') {
    g.fillGradientStyle(theme.accent, theme.accent, theme.accent, theme.accent, 0, 0, 0.16, 0.16);
    g.fillRect(0, H * 0.45, W, H * 0.4);
  }
}

/* ------------------------------------------------------------- forest */

function drawForest(ctx: Ctx): void {
  const { theme, rand } = ctx;
  stars(ctx, 80, H * 0.5);
  moon(ctx, W - 150, 96, 38, 0xd8fff0, 0xeafff6);
  lightRays(ctx, theme.accent, 0.035, 4);

  // Puffy clouds
  const clouds = layer(ctx, DEPTH.clouds, 0.08);
  const cloudColor = mix(theme.sky, theme.cloud, 0.22);
  for (let x = 60; x < spanFor(ctx, 0.08); x += 260 + rand() * 120) {
    puffyCloud(clouds, x, 60 + rand() * 120, 120 + rand() * 90, cloudColor);
  }

  // Far rolling mountains with soft ridge light
  const far = layer(ctx, DEPTH.parallaxFar, 0.12);
  for (let x = -200; x < spanFor(ctx, 0.12); x += 260) {
    const h = 170 + rand() * 90;
    const w = 300 + rand() * 120;
    far.fillStyle(theme.hillFar, 1);
    far.fillTriangle(x, H, x + w / 2, H - h, x + w, H);
    far.fillStyle(shade(theme.hillFar, 0.12), 1);
    far.fillTriangle(x + w / 2, H - h, x + w / 2 - 26, H - h + 40, x + w / 2 + 10, H - h + 48);
  }

  // Mid pine forest
  const mid = layer(ctx, DEPTH.hills, 0.3);
  const midColor = theme.hillMid ?? theme.hillFar;
  mid.fillStyle(midColor, 1);
  for (let x = -100; x < spanFor(ctx, 0.3); x += 220) {
    mid.fillEllipse(x, H - 40, 320, 150);
  }
  for (let x = -40; x < spanFor(ctx, 0.3); x += 26 + rand() * 22) {
    pine(mid, x, H - 70 + rand() * 30, 90 + rand() * 70, midColor, theme.accent);
  }

  groundMist(ctx, theme.cloud, 0.12, DEPTH.hills + 1);

  // Near dark pines
  const near = layer(ctx, DEPTH.parallaxMid, 0.5);
  for (let x = -60; x < spanFor(ctx, 0.5); x += 60 + rand() * 70) {
    pine(near, x, H + 10, 150 + rand() * 110, theme.hillNear);
  }
}

/* ------------------------------------------------------------- cavern */

function drawCavern(ctx: Ctx): void {
  const { theme, rand } = ctx;

  // Distant crystal glints in the dark (like stars underground)
  stars(ctx, 40, H * 0.8);

  // Far: cave wall with stalactites and stalagmites
  const far = layer(ctx, DEPTH.parallaxFar, 0.12);
  far.fillStyle(theme.hillFar, 1);
  far.fillRect(-200, 0, spanFor(ctx, 0.12) + 200, 46);
  for (let x = -200; x < spanFor(ctx, 0.12); x += 34 + rand() * 40) {
    const h = 50 + rand() * 120;
    far.fillTriangle(x, 40, x + 18 + rand() * 18, 40 + h, x + 40, 40);
  }
  for (let x = -200; x < spanFor(ctx, 0.12); x += 60 + rand() * 60) {
    const h = 60 + rand() * 140;
    far.fillTriangle(x, H, x + 30, H - h, x + 64, H);
  }

  // Mid: glowing crystal clusters on rock mounds
  const mid = layer(ctx, DEPTH.hills, 0.28);
  const midColor = theme.hillMid ?? theme.hillFar;
  const crystalColors = [theme.accent, 0x9a6cff, 0x7fd8ff, 0xd38bff];
  for (let x = -100; x < spanFor(ctx, 0.28); x += 180 + rand() * 120) {
    const mh = 90 + rand() * 80;
    mid.fillStyle(midColor, 1);
    mid.fillEllipse(x, H - 10, 240, mh * 2);
    const col = crystalColors[Math.floor(rand() * crystalColors.length)];
    const cx = x - 30 + rand() * 60;
    const cy = H - mh + 10;
    mid.fillStyle(col, 0.08);
    mid.fillCircle(cx, cy - 20, 70);
    mid.fillStyle(col, 0.12);
    mid.fillCircle(cx, cy - 20, 40);
    for (let k = 0; k < 4; k++) {
      const ox = (k - 1.5) * 13;
      const ch = 30 + rand() * 40;
      const lean = (k - 1.5) * 6;
      mid.fillStyle(col, 0.9);
      mid.fillTriangle(cx + ox - 6, cy, cx + ox + lean, cy - ch, cx + ox + 6, cy);
      mid.fillStyle(0xffffff, 0.45);
      mid.fillTriangle(cx + ox - 2, cy, cx + ox + lean, cy - ch, cx + ox + 1, cy - 4);
    }
  }

  // Ceiling stalactites (mid, darker)
  const ceil = layer(ctx, DEPTH.clouds, 0.22);
  ceil.fillStyle(shade(theme.hillFar, -0.25), 1);
  ceil.fillRect(-200, 0, spanFor(ctx, 0.22) + 200, 22);
  for (let x = -200; x < spanFor(ctx, 0.22); x += 40 + rand() * 60) {
    const h = 30 + rand() * 80;
    ceil.fillTriangle(x, 20, x + 14, 20 + h, x + 30, 20);
  }

  // Near: rock pillars
  const near = layer(ctx, DEPTH.parallaxMid, 0.48).setAlpha(0.8);
  const pillar = shade(theme.hillNear, -0.45);
  for (let x = 200; x < spanFor(ctx, 0.48); x += 520 + rand() * 320) {
    const w = 30 + rand() * 20;
    near.fillStyle(pillar, 1);
    near.fillRect(x, 0, w, H);
    near.fillTriangle(x - 16, H, x, H - 70, x, H);
    near.fillTriangle(x + w, H - 60, x + w + 18, H, x + w, H);
    near.fillTriangle(x - 12, 0, x, 60, x, 0);
    near.fillStyle(theme.accent, 0.12);
    near.fillRect(x + 3, 0, 2, H);
  }

  groundMist(ctx, theme.accent, 0.08);
}

/* ----------------------------------------------------------- aqueduct */

function drawAqueduct(ctx: Ctx): void {
  const { theme, rand } = ctx;
  stars(ctx, 30, H * 0.3);
  lightRays(ctx, 0xbfe9ff, 0.05, 5);

  // Far colonnade: arched viaduct
  const far = layer(ctx, DEPTH.parallaxFar, 0.14);
  const arch = 110;
  const baseY = H - 150;
  far.fillStyle(theme.hillFar, 1);
  far.fillRect(-200, baseY - arch * 0.75 - 26, spanFor(ctx, 0.14) + 200, 26);
  for (let x = -200; x < spanFor(ctx, 0.14); x += arch) {
    far.fillRect(x, baseY - arch * 0.75, 20, H);
    far.lineStyle(16, theme.hillFar, 1);
    far.beginPath();
    far.arc(x + arch / 2 + 10, baseY - arch * 0.25, arch / 2 - 2, Math.PI, 0, false);
    far.strokePath();
    far.fillStyle(theme.hillFar, 1);
  }

  // Mid: waterfalls pouring between ruined pillars
  const mid = layer(ctx, DEPTH.hills, 0.3);
  const midColor = theme.hillMid ?? theme.hillFar;
  for (let x = -60; x < spanFor(ctx, 0.3); x += 280 + rand() * 120) {
    const pw = 60 + rand() * 30;
    const ph = 200 + rand() * 120;
    mid.fillStyle(midColor, 1);
    mid.fillRect(x, H - ph, pw, ph);
    mid.fillRect(x - 8, H - ph - 14, pw + 16, 16);
    mid.fillStyle(shade(midColor, 0.15), 1);
    mid.fillRect(x + 6, H - ph, 6, ph);
    // waterfall
    mid.fillStyle(0x8fd6ff, 0.22);
    mid.fillRect(x + pw + 10, H - ph + 10, 30, ph);
    mid.fillStyle(0xffffff, 0.18);
    mid.fillRect(x + pw + 16, H - ph + 10, 4, ph);
    mid.fillRect(x + pw + 30, H - ph + 10, 3, ph);
    mid.fillStyle(0xffffff, 0.15);
    mid.fillEllipse(x + pw + 25, H - 40, 70, 22);
  }

  // Near: dark arches framing the scene
  const near = layer(ctx, DEPTH.parallaxMid, 0.5);
  for (let x = 0; x < spanFor(ctx, 0.5); x += 420 + rand() * 200) {
    near.fillStyle(theme.hillNear, 1);
    near.fillRect(x, 120, 40, H);
    near.fillRect(x + 220, 120, 40, H);
    near.lineStyle(26, theme.hillNear, 1);
    near.beginPath();
    near.arc(x + 130, 130, 110, Math.PI, 0, false);
    near.strokePath();
  }

  // Glowing water surface at the bottom
  const water = ctx.scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.parallaxMid + 1);
  water.fillGradientStyle(theme.accent, theme.accent, 0x0b2a4a, 0x0b2a4a, 0, 0, 0.35, 0.35);
  water.fillRect(0, H - 120, W, 120);
  pulse(ctx, water, 0.6, 2200);
}

/* ------------------------------------------------------------ citadel */

function drawCitadel(ctx: Ctx): void {
  const { theme, rand, scene } = ctx;
  stars(ctx, 110, H * 0.55);
  moon(ctx, 170, 92, 44, 0xbfefff, 0xf2fbff);

  // Aurora ribbons
  const auroraColors = [0x6ef2b8, 0x5ee7ff, 0xb48cff];
  auroraColors.forEach((col, i) => {
    const a = scene.add.graphics().setScrollFactor(0.04, 0).setDepth(DEPTH.background);
    const baseY = 70 + i * 34;
    for (let x = -40; x < W + 120; x += 8) {
      const y = baseY + Math.sin(x / 90 + i) * 26 + Math.sin(x / 37) * 6;
      const h = 50 + Math.sin(x / 55 + i * 2) * 22;
      a.fillGradientStyle(col, col, col, col, 0, 0, 0.16, 0.16);
      a.fillRect(x, y - h, 9, h);
      a.fillStyle(col, 0.2);
      a.fillRect(x, y, 9, 2);
    }
    pulse(ctx, a, 0.35, 3000 + i * 900);
  });

  // Far snowy mountains with caps
  const far = layer(ctx, DEPTH.parallaxFar, 0.12);
  for (let x = -200; x < spanFor(ctx, 0.12); x += 230) {
    const h = 190 + rand() * 90;
    const w = 300 + rand() * 80;
    const px = x + w / 2;
    far.fillStyle(theme.hillFar, 1);
    far.fillTriangle(x, H, px, H - h, x + w, H);
    far.fillStyle(0xe8f8ff, 0.85);
    far.fillTriangle(px, H - h, px - 34, H - h + 58, px + 34, H - h + 58);
    far.fillStyle(theme.hillFar, 1);
    far.fillTriangle(px - 34, H - h + 58, px - 18, H - h + 44, px - 4, H - h + 58);
    far.fillTriangle(px + 4, H - h + 58, px + 18, H - h + 46, px + 34, H - h + 58);
  }

  // Mid: ice castle spires
  const mid = layer(ctx, DEPTH.hills, 0.28);
  const midColor = theme.hillMid ?? theme.hillFar;
  for (let x = 0; x < spanFor(ctx, 0.28); x += 380 + rand() * 200) {
    const towers = 3 + Math.floor(rand() * 3);
    for (let t = 0; t < towers; t++) {
      const tw = 26 + rand() * 18;
      const th = 150 + rand() * 160;
      const tx = x + t * 46;
      mid.fillStyle(midColor, 1);
      mid.fillRect(tx, H - th, tw, th);
      mid.fillTriangle(tx - 6, H - th, tx + tw / 2, H - th - 60 - rand() * 30, tx + tw + 6, H - th);
      mid.fillStyle(0xbfefff, 0.5);
      mid.fillRect(tx + tw / 2 - 3, H - th + 30, 6, 10);
      mid.fillStyle(0xbfefff, 0.2);
      mid.fillRect(tx + 3, H - th, 3, th);
    }
    mid.fillStyle(midColor, 1);
    mid.fillRect(x - 10, H - 110, towers * 46 + 20, 110);
  }

  groundMist(ctx, 0xd9f5ff, 0.14, DEPTH.hills + 1);

  // Near: frosted pines
  const near = layer(ctx, DEPTH.parallaxMid, 0.5);
  for (let x = -60; x < spanFor(ctx, 0.5); x += 90 + rand() * 90) {
    pine(near, x, H + 10, 150 + rand() * 100, theme.hillNear, 0xe8f8ff);
  }
}

/* ------------------------------------------------------------ inferno */

function drawInferno(ctx: Ctx): void {
  const { theme, rand, scene } = ctx;

  // Blood sun low on the horizon
  const sun = scene.add.graphics().setScrollFactor(0.03, 0).setDepth(DEPTH.background);
  for (let i = 6; i >= 1; i--) {
    sun.fillStyle(0xff5a2f, 0.04);
    sun.fillCircle(W * 0.62, H * 0.42, 60 + i * 18);
  }
  sun.fillStyle(0xff7a3d, 0.85);
  sun.fillCircle(W * 0.62, H * 0.42, 60);
  sun.fillStyle(0xffc26b, 0.5);
  sun.fillCircle(W * 0.62 - 10, H * 0.42 - 12, 34);
  pulse(ctx, sun, 0.8, 2000);

  // Smoke clouds
  const smoke = layer(ctx, DEPTH.clouds, 0.08);
  const smokeColor = mix(theme.sky, 0x4a2028, 0.7);
  for (let x = 40; x < spanFor(ctx, 0.08); x += 240 + rand() * 120) {
    puffyCloud(smoke, x, 70 + rand() * 110, 140 + rand() * 90, smokeColor);
  }

  // Far volcanoes with lava rivers & glowing craters
  const far = layer(ctx, DEPTH.parallaxFar, 0.12);
  for (let x = -200; x < spanFor(ctx, 0.12); x += 320 + rand() * 120) {
    const h = 200 + rand() * 90;
    const w = 340;
    const px = x + w / 2;
    far.fillStyle(theme.hillFar, 1);
    far.fillPoints(
      [
        new Phaser.Math.Vector2(x, H),
        new Phaser.Math.Vector2(px - 28, H - h),
        new Phaser.Math.Vector2(px + 28, H - h),
        new Phaser.Math.Vector2(x + w, H),
      ],
      true,
    );
    // Crater glow + ash plume
    far.fillStyle(0xff7a2f, 0.22);
    far.fillEllipse(px, H - h - 2, 70, 14);
    far.fillStyle(0xffb347, 0.95);
    far.fillRect(px - 26, H - h, 52, 3);
    far.lineStyle(4, 0xff7a2f, 0.75);
    far.beginPath();
    far.moveTo(px - 6, H - h + 4);
    far.lineTo(px - 20, H - h + 70);
    far.lineTo(px - 8, H - h + 120);
    far.lineTo(px - 30, H);
    far.strokePath();
  }

  // Mid jagged crags
  const mid = layer(ctx, DEPTH.hills, 0.3);
  const midColor = theme.hillMid ?? theme.hillFar;
  mid.fillStyle(midColor, 1);
  let px = -100;
  const pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(px, H)];
  while (px < spanFor(ctx, 0.3)) {
    pts.push(new Phaser.Math.Vector2(px, H - 80 - rand() * 150));
    px += 30 + rand() * 50;
    pts.push(new Phaser.Math.Vector2(px, H - 40 - rand() * 60));
    px += 30 + rand() * 50;
  }
  pts.push(new Phaser.Math.Vector2(px, H));
  mid.fillPoints(pts, true);
  mid.lineStyle(2, 0xff7a2f, 0.25);
  mid.strokePoints(pts.slice(1, -1), false);

  // Near dark spires
  const near = layer(ctx, DEPTH.parallaxMid, 0.5);
  near.fillStyle(theme.hillNear, 1);
  for (let x = -40; x < spanFor(ctx, 0.5); x += 120 + rand() * 140) {
    const h = 120 + rand() * 160;
    near.fillTriangle(x, H, x + 22, H - h, x + 54, H);
    near.fillTriangle(x + 30, H, x + 60, H - h * 0.6, x + 90, H);
  }

  // Lava glow rising from below
  const glow = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.parallaxMid + 1);
  glow.fillGradientStyle(0xff5a2f, 0xff5a2f, 0xffa040, 0xffa040, 0, 0, 0.32, 0.32);
  glow.fillRect(0, H - 150, W, 150);
  pulse(ctx, glow, 0.55, 1600);
}

/* ------------------------------------------------- particles/vignette */

function addAmbientParticles(ctx: Ctx): void {
  const { theme, scene } = ctx;
  if (ctx.reduced || !theme.ambientParticle) return;
  const p = theme.ambientParticle;
  const pColor =
    p === 'leaf'
      ? 0xc6ff8a
      : p === 'snow'
        ? 0xe8fbff
        : p === 'ember'
          ? 0xff8a3d
          : p === 'bubble'
            ? 0xbfe9ff
            : theme.accent;
  const rising = p === 'bubble' || p === 'ember';
  const floating = p === 'leaf' || p === 'crystal';

  const emitter = scene.add.particles(0, 0, TEX.particle, {
    x: { min: 0, max: W },
    y: floating ? { min: 60, max: H - 40 } : rising ? H + 10 : -10,
    speedX: { min: -22, max: 22 },
    speedY: floating ? { min: -14, max: 14 } : rising ? { min: -48, max: -18 } : { min: 16, max: 46 },
    lifespan: floating ? 3200 : 4600,
    frequency: floating ? 160 : 170,
    maxAliveParticles: 32,
    scale: floating ? { start: 0.15, end: 0.55 } : { start: 0.5, end: 0.12 },
    alpha: floating ? { start: 0, end: 0.9 } : { start: 0.65, end: 0 },
    tint: pColor,
    blendMode: p === 'snow' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD,
  });
  emitter.setScrollFactor(0).setDepth(DEPTH.clouds + 1);
  scene.events.once('shutdown', () => emitter.destroy());
}

function drawVignette(scene: Phaser.Scene): void {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.foregroundDecor + 1);
  const c = 0x05040c;
  const s = 90;
  g.fillGradientStyle(c, c, c, c, 0.45, 0.45, 0, 0);
  g.fillRect(0, 0, W, s);
  g.fillGradientStyle(c, c, c, c, 0, 0, 0.45, 0.45);
  g.fillRect(0, H - s, W, s);
  g.fillGradientStyle(c, c, c, c, 0.4, 0, 0.4, 0);
  g.fillRect(0, 0, s, H);
  g.fillGradientStyle(c, c, c, c, 0, 0.4, 0, 0.4);
  g.fillRect(W - s, 0, s, H);
}
