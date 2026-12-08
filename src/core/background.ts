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
export function createBackground(scene: Phaser.Scene, theme: Theme, worldWidth: number): void {
  const reduced = save.settings.reducedMotion;
  const span = Math.max(worldWidth, GAME.WIDTH) + 320;
  const rand = seededRandom(42);

  // Layer 0: Sky backdrop + atmospheric horizon band + celestial accent
  scene.add
    .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, theme.sky)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(DEPTH.background);

  if (theme.skyBottom) {
    scene.add
      .rectangle(0, GAME.HEIGHT * 0.48, GAME.WIDTH, GAME.HEIGHT * 0.52, theme.skyBottom, 0.55)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.background);
  }

  scene.add
    .circle(GAME.WIDTH - 140, 102, 46, theme.accent, 0.16)
    .setScrollFactor(0)
    .setDepth(DEPTH.background);
  scene.add
    .circle(GAME.WIDTH - 140, 102, 78, theme.accent, 0.07)
    .setScrollFactor(0)
    .setDepth(DEPTH.background);

  // Diagonal god-rays / aurora ribbons (static screen-space, ultra-cheap)
  for (let i = 0; i < 4; i++) {
    scene.add
      .rectangle(160 + i * 220, GAME.HEIGHT / 2, 44, GAME.HEIGHT + 80, theme.accent, 0.035)
      .setAngle(-18)
      .setScrollFactor(0)
      .setDepth(DEPTH.background);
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
