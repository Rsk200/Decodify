import Phaser from 'phaser';
import { LAYER_SIZE, type Biome } from '@/art/manifest';
import { DEPTH, GAME } from '@/config/game';
import { SOFTWARE_GPU } from '@/core/hd';
import { TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';
import type { SceneryKind, Theme } from '@/types';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

interface LayerPlan {
  id: 'far' | 'mid' | 'near' | 'fore';
  factor: number;
  depth: number;
  alpha?: number;
}

const PLAN: readonly LayerPlan[] = [
  { id: 'far', factor: 0.1, depth: DEPTH.parallaxFar },
  { id: 'mid', factor: 0.28, depth: DEPTH.hills },
  { id: 'near', factor: 0.5, depth: DEPTH.parallaxMid },
];

/** Mood light per biome: `[light tint, light x, light y, size, ground mist colour]`. */
const MOOD: Record<Biome, { light: number; x: number; y: number; mist: number; mistAlpha: number }> = {
  forest: { light: 0xd9ffe0, x: 742, y: 118, mist: 0x8fe0b0, mistAlpha: 0.2 },
  cavern: { light: 0x7fb0ff, x: 560, y: 300, mist: 0x5a6cff, mistAlpha: 0.2 },
  aqueduct: { light: 0xdffbff, x: 300, y: 60, mist: 0x8ff0ff, mistAlpha: 0.24 },
  citadel: { light: 0xe9f6ff, x: 210, y: 112, mist: 0xcfe6fa, mistAlpha: 0.22 },
  inferno: { light: 0xff8a3a, x: 600, y: 300, mist: 0xff5a1f, mistAlpha: 0.26 },
};

export interface BackgroundOptions {
  vignette?: boolean;
  /** Draw the dark, blurred silhouettes in front of the action. */
  foreground?: boolean;
  /** Slow automatic drift for menus (px/s of virtual camera motion). */
  drift?: number;
}

/**
 * Painted parallax scenery (§12.2 & §13): a static sky, three repeating layers with
 * atmospheric depth, drifting motes, light shafts and an optional foreground.
 * Reduced motion flattens the parallax and stops every ambient loop.
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  worldWidth: number,
  options: BackgroundOptions = {},
): void {
  const biome: SceneryKind = theme.scenery ?? 'forest';
  const reduced = save.settings.reducedMotion;
  const mood = MOOD[biome];

  scene.add.image(0, 0, `${biome}-sky`).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.background);

  // Large blended glows are the costliest pixels on machines without a GPU
  const lite = SOFTWARE_GPU;

  const light = scene.add
    .image(mood.x, mood.y, TEX.glow)
    .setScrollFactor(0)
    .setDepth(DEPTH.background + 1)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setTint(mood.light)
    .setScale(4.2)
    .setAlpha(0.3)
    .setVisible(!lite);
  if (!reduced) {
    scene.tweens.add({ targets: light, alpha: 0.5, scale: 4.8, duration: 3400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  const plans = options.foreground && !lite
    ? [...PLAN, { id: 'fore' as const, factor: 1.25, depth: DEPTH.foregroundDecor, alpha: 0.92 }]
    : PLAN;
  for (const plan of plans) {
    const { w, h } = LAYER_SIZE[plan.id];
    const factor = reduced && plan.id !== 'fore' ? plan.factor * 0.35 : plan.factor;
    const drift = reduced ? 0 : (options.drift ?? 0) * plan.factor;
    // The near foreground hugs the bottom edge so it never hides the hero.
    const y = plan.id === 'fore' ? H - h + 104 : 0;
    const span = Math.max(0, worldWidth - W) * factor + W;
    const count = Math.ceil(span / w) + (drift ? 1 : 0);
    const strip: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < count; i++) {
      strip.push(
        scene.add
          .image(i * w, y, `${biome}-${plan.id}`)
          .setOrigin(0)
          .setScrollFactor(factor, 0)
          .setDepth(plan.depth)
          .setAlpha(plan.alpha ?? 1),
      );
    }
    if (drift) {
      const loop = scene.tweens.addCounter({
        from: 0,
        to: w,
        duration: (w / drift) * 1000,
        repeat: -1,
        onUpdate: (t) => strip.forEach((img, i) => (img.x = i * w - (t.getValue() ?? 0))),
      });
      scene.events.once('shutdown', () => loop.remove());
    }
  }

  // Rolling ground mist between the mid and near layers
  for (let i = 0; i < (lite ? 0 : 3); i++) {
    const mist = scene.add
      .image(i * 380 + 80, H - 40, TEX.glow)
      .setScrollFactor(0)
      .setDepth(DEPTH.hills + 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(mood.mist)
      .setAlpha(mood.mistAlpha)
      .setScale(6, 2.2);
    if (!reduced) {
      scene.tweens.add({
        targets: mist,
        x: mist.x + 130,
        alpha: mood.mistAlpha * 0.45,
        duration: 5200 + i * 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  if (!reduced && !lite) addMotes(scene, theme);
  if (options.vignette && !lite) drawVignette(scene);
}

/** Bounded ambient particles in two depths (behind and in front of the action). */
function addMotes(scene: Phaser.Scene, theme: Theme): void {
  const kind = theme.ambientParticle;
  if (!kind) return;
  const add = Phaser.BlendModes.ADD;
  const normal = Phaser.BlendModes.NORMAL;
  const area = { x: { min: -20, max: W + 20 } };
  const configs: Record<typeof kind, Array<{ key: string; near: boolean; cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig }>> = {
    leaf: [
      {
        key: TEX.fxLeaf,
        near: true,
        cfg: {
          ...area, y: -12, speedX: { min: -46, max: -12 }, speedY: { min: 22, max: 50 }, lifespan: 12000,
          rotate: { start: 0, end: 540 }, scale: { min: 0.5, max: 1 }, alpha: { start: 0.85, end: 0.5 },
          tint: [0x9be070, 0x5fb46a, 0xe8d070], frequency: 900, maxAliveParticles: 14,
        },
      },
      {
        key: TEX.particle,
        near: false,
        cfg: {
          ...area, y: { min: 160, max: H - 40 }, speedX: { min: -14, max: 14 }, speedY: { min: -12, max: 10 }, lifespan: 3600,
          scale: { start: 0.3, end: 0.9 }, alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.95 },
          tint: 0xf6ff9a, blendMode: add, frequency: 170, maxAliveParticles: 22,
        },
      },
    ],
    crystal: [
      {
        key: TEX.particle,
        near: false,
        cfg: {
          ...area, y: { min: 40, max: H }, speedY: { min: -16, max: -4 }, speedX: { min: -6, max: 6 }, lifespan: 4200,
          scale: { start: 0.25, end: 0.75 }, alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.9 },
          tint: [0x8ff4ff, 0xc9a0ff, 0xffffff], blendMode: add, frequency: 120, maxAliveParticles: 34,
        },
      },
    ],
    bubble: [
      {
        key: TEX.particle,
        near: false,
        cfg: {
          ...area, y: H + 10, speedY: { min: -46, max: -18 }, speedX: { min: -8, max: 8 }, lifespan: 9000,
          scale: { min: 0.3, max: 0.95 }, alpha: { start: 0.7, end: 0 }, tint: [0xdffbff, 0x8ff0ff], blendMode: add,
          frequency: 260, maxAliveParticles: 32,
        },
      },
    ],
    snow: [
      {
        key: TEX.particle,
        near: false,
        cfg: {
          ...area, y: -10, speedY: { min: 26, max: 58 }, speedX: { min: -34, max: -6 }, lifespan: 12000,
          scale: { min: 0.25, max: 0.65 }, alpha: 0.85, frequency: 130, maxAliveParticles: 60, blendMode: normal,
        },
      },
      {
        key: TEX.particle,
        near: true,
        cfg: {
          ...area, y: -10, speedY: { min: 80, max: 130 }, speedX: { min: -80, max: -40 }, lifespan: 6500,
          scale: { min: 0.8, max: 1.5 }, alpha: 0.5, frequency: 420, maxAliveParticles: 14, blendMode: normal,
        },
      },
    ],
    ember: [
      {
        key: TEX.particle,
        near: false,
        cfg: {
          ...area, y: H + 8, speedY: { min: -86, max: -30 }, speedX: { min: -26, max: 26 }, lifespan: 6500,
          scale: { start: 0.8, end: 0.1 }, alpha: { start: 1, end: 0 }, tint: [0xffc04a, 0xff7a2f, 0xff4a1a], blendMode: add,
          frequency: 110, maxAliveParticles: 50,
        },
      },
      {
        key: TEX.particle,
        near: true,
        cfg: {
          ...area, y: H + 8, speedY: { min: -150, max: -80 }, speedX: { min: -40, max: 40 }, lifespan: 4200,
          scale: { start: 1.3, end: 0.2 }, alpha: { start: 0.8, end: 0 }, tint: 0xff8a3a, blendMode: add,
          frequency: 520, maxAliveParticles: 10,
        },
      },
    ],
  };
  for (const { key, near, cfg } of configs[kind]) {
    scene.add
      .particles(0, 0, key, { advance: 3000, ...cfg })
      .setScrollFactor(0)
      .setDepth(near ? DEPTH.foregroundDecor - 1 : DEPTH.clouds + 2);
  }
}

export function drawVignette(scene: Phaser.Scene, strength = 0.5): void {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.foregroundDecor + 1);
  const c = 0x05040c;
  const s = 120;
  g.fillGradientStyle(c, c, c, c, strength, strength, 0, 0);
  g.fillRect(0, 0, W, s);
  g.fillGradientStyle(c, c, c, c, 0, 0, strength, strength);
  g.fillRect(0, H - s, W, s);
  g.fillGradientStyle(c, c, c, c, strength * 0.8, 0, strength * 0.8, 0);
  g.fillRect(0, 0, s, H);
  g.fillGradientStyle(c, c, c, c, 0, strength * 0.8, 0, strength * 0.8);
  g.fillRect(W - s, 0, s, H);
}
