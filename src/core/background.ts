import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';
import { seededRandom } from '@/utils/math';
import type { Theme } from '@/types';

/**
 * 4-Layer Atmospheric Biome Parallax + Ambient Emitter (§12.2 & §13).
 *
 * Respects `save.settings.reducedMotion` (reduces parallax scroll multipliers
 * and disables continuous ambient particles when enabled) and keeps active
 * ambient particles strictly bounded (< 45 on screen, well within the 300 budget).
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  worldWidth: number,
  options: { vignette?: boolean } = {},
): void {
  const reduced = save.settings.reducedMotion;
  const span = Math.max(worldWidth, GAME.WIDTH) + 320;
  const rand = seededRandom(42);

  // Layer 0: Gradient sky backdrop + horizon glow + twinkling stars + celestial accent
  const sky = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
  const skyBottom = theme.skyBottom ?? theme.sky;
  sky.fillGradientStyle(theme.sky, theme.sky, skyBottom, skyBottom, 1);
  sky.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
  // Warm horizon haze
  sky.fillStyle(theme.accent, 0.05);
  sky.fillRect(0, GAME.HEIGHT * 0.55, GAME.WIDTH, GAME.HEIGHT * 0.45);
  sky.fillStyle(theme.accent, 0.04);
  sky.fillRect(0, GAME.HEIGHT * 0.72, GAME.WIDTH, GAME.HEIGHT * 0.28);

  // Star field (static dots + a few twinkling sparkles)
  const starRand = seededRandom(7);
  const stars = scene.add.graphics().setScrollFactor(0.02, 0).setDepth(DEPTH.background);
  for (let i = 0; i < 70; i++) {
    const sx = starRand() * (GAME.WIDTH + 40);
    const sy = starRand() * GAME.HEIGHT * 0.55;
    const big = starRand() > 0.85;
    stars.fillStyle(0xffffff, 0.15 + starRand() * 0.35);
    stars.fillCircle(sx, sy, big ? 1.6 : 0.9);
  }
  if (!reduced) {
    for (let i = 0; i < 7; i++) {
      const tw = scene.add
        .image(60 + starRand() * (GAME.WIDTH - 120), 20 + starRand() * 170, TEX.particle)
        .setScrollFactor(0)
        .setDepth(DEPTH.background)
        .setTint(i % 2 === 0 ? 0xffffff : theme.accent)
        .setScale(0.35)
        .setAlpha(0.2);
      scene.tweens.add({
        targets: tw,
        alpha: 0.95,
        scale: 0.6,
        duration: 900 + starRand() * 1400,
        delay: starRand() * 2000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  // Moon / core with layered glow
  const moonX = GAME.WIDTH - 140;
  const moonY = 102;
  const halo = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
  for (let i = 5; i >= 1; i--) {
    halo.fillStyle(theme.accent, 0.035);
    halo.fillCircle(moonX, moonY, 46 + i * 16);
  }
  halo.fillStyle(theme.accent, 0.22);
  halo.fillCircle(moonX, moonY, 46);
  halo.fillStyle(0xffffff, 0.16);
  halo.fillCircle(moonX - 10, moonY - 10, 24);
  if (!reduced) {
    scene.tweens.add({
      targets: halo,
      alpha: 0.75,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // Diagonal god-rays / aurora ribbons (static screen-space, ultra-cheap)
  for (let i = 0; i < 4; i++) {
    const ray = scene.add
      .rectangle(160 + i * 220, GAME.HEIGHT / 2, 44 + (i % 2) * 26, GAME.HEIGHT + 80, theme.accent, 0.04)
      .setAngle(-18)
      .setScrollFactor(0)
      .setDepth(DEPTH.background);
    if (!reduced) {
      scene.tweens.add({
        targets: ray,
        alpha: 0.35,
        duration: 3000 + i * 700,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  // Soft screen vignette (framing; stays below gameplay-critical contrast)
  if (options.vignette) {
    const vignette = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.foregroundDecor + 1);
    for (let i = 0; i < 5; i++) {
      vignette.lineStyle(26, 0x05040c, 0.075);
      vignette.strokeRect(i * 13 - 13, i * 13 - 13, GAME.WIDTH - i * 26 + 26, GAME.HEIGHT - i * 26 + 26);
    }
  }

  // Layer 1: Far silhouettes (mountains / cavern vaults / citadel spires)
  const farFactor = reduced ? 0.04 : 0.14;
  const far = scene.add.graphics().setDepth(DEPTH.parallaxFar).setScrollFactor(farFactor, 0);
  far.fillStyle(theme.hillFar, 0.95);
  for (let x = -160; x < span; x += 220) {
    const h = 150 + rand() * 95;
    far.fillTriangle(x, GAME.HEIGHT, x + 130, GAME.HEIGHT - h, x + 260, GAME.HEIGHT);
  }

  // Layer 2: Drifting clouds / mist wisps
  const cloudFactor = reduced ? 0.05 : 0.12;
  const clouds = scene.add.graphics().setDepth(DEPTH.clouds).setScrollFactor(cloudFactor, 0);
  clouds.fillStyle(theme.cloud, 0.22);
  for (let x = 30; x < span; x += 210) {
    const y = 55 + rand() * 130;
    const w = 85 + rand() * 75;
    clouds.fillEllipse(x, y, w, w * 0.34);
  }

  // Layer 3: Midground arches / tree canopy / pillars
  const midFactor = reduced ? 0.08 : 0.28;
  const mid = scene.add
    .graphics()
    .setDepth(DEPTH.hills)
    .setScrollFactor(midFactor, 0);
  mid.fillStyle(theme.hillMid ?? theme.hillFar, 0.9);
  for (let x = -120; x < span; x += 175) {
    const w = 180 + rand() * 90;
    const h = 95 + rand() * 65;
    mid.fillRoundedRect(x, GAME.HEIGHT - h, w * 0.55, h + 20, 18);
  }

  // Layer 4: Near ridge silhouettes
  const nearFactor = reduced ? 0.12 : 0.45;
  const near = scene.add
    .graphics()
    .setDepth(DEPTH.parallaxMid)
    .setScrollFactor(nearFactor, 0);
  near.fillStyle(theme.hillNear, 0.92);
  for (let x = -120; x < span; x += 150) {
    const w = 185 + rand() * 95;
    const h = 68 + rand() * 48;
    near.fillEllipse(x + w / 2, GAME.HEIGHT + 10, w, h * 2);
  }

  // Ambient biome particles (pooled by Phaser, strictly capped < 36 active particles)
  if (!reduced && theme.ambientParticle) {
    const pColor =
      theme.ambientParticle === 'leaf'
        ? 0x8be89e
        : theme.ambientParticle === 'snow'
          ? 0xe8fbff
          : theme.ambientParticle === 'ember'
            ? 0xff8a3d
            : theme.accent;

    const vy =
      theme.ambientParticle === 'bubble' || theme.ambientParticle === 'ember'
        ? { min: -42, max: -16 }
        : { min: 14, max: 42 };

    const emitter = scene.add.particles(0, 0, TEX.particle, {
      x: { min: 0, max: GAME.WIDTH },
      y:
        theme.ambientParticle === 'bubble' || theme.ambientParticle === 'ember'
          ? GAME.HEIGHT + 10
          : -10,
      speedX: { min: -18, max: 18 },
      speedY: vy,
      lifespan: 4200,
      frequency: 190,
      maxAliveParticles: 28,
      scale: { start: 0.45, end: 0.1 },
      alpha: { start: 0.55, end: 0 },
      tint: pColor,
    });
    emitter.setScrollFactor(0).setDepth(DEPTH.clouds + 1);
    scene.events.once('shutdown', () => emitter.destroy());
  }
}
