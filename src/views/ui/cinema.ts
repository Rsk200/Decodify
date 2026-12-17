import Phaser from 'phaser';
import type { Biome } from '@/art/manifest';
import { DEPTH, GAME } from '@/config/game';
import { splashTexture, type HeroLook } from '@/core/heroLook';
import { TEX } from '@/core/textures';
import { save } from '@/systems/SaveManager';
import { UI_COLORS, paintMetalText } from '@/views/ui/theme';

const ADD = Phaser.BlendModes.ADD;

/** Screen-filling painted backdrop (sky, far and mid layers) dimmed for menus and cutscenes. */
export function addBackdrop(scene: Phaser.Scene, biome: Biome, dim = 0.45, offset = 0): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(DEPTH.background);
  c.add(scene.add.image(0, 0, `${biome}-sky`).setOrigin(0));
  c.add(scene.add.image(-offset * 0.5, 0, `${biome}-far`).setOrigin(0));
  c.add(scene.add.image(-offset, 0, `${biome}-mid`).setOrigin(0));
  if (dim > 0) c.add(scene.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x070512, dim).setOrigin(0));
  return c;
}

/** A Guardian's key art standing at `(x, feetY)` in a pool of their own light. */
export function addHero(
  scene: Phaser.Scene,
  x: number,
  feetY: number,
  look: HeroLook,
  scale: number,
  options: { flip?: boolean; light?: number } = {},
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, feetY);
  if (options.light !== undefined) {
    c.add(scene.add.image(0, -scale * 36, TEX.glow).setTint(options.light).setScale(scale * 0.8).setAlpha(0.4).setBlendMode(ADD));
  }
  c.add(scene.add.ellipse(0, 0, scale * 44, scale * 7, 0x000000, 0.4));
  const body = scene.add
    .image(0, 0, splashTexture(look))
    .setOrigin(0.5, 110 / 120)
    .setScale(scale)
    .setFlipX(Boolean(options.flip));
  c.add(body);
  if (!save.settings.reducedMotion) {
    scene.tweens.add({ targets: body, scaleY: scale * 1.013, duration: 1600 + (x % 7) * 60, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  return c;
}

/** Slowly breathing light. */
export function addLight(scene: Phaser.Scene, x: number, y: number, tint: number, scale: number, alpha = 0.6): Phaser.GameObjects.Image {
  const g = scene.add.image(x, y, TEX.glow).setTint(tint).setScale(scale).setAlpha(alpha).setBlendMode(ADD);
  if (!save.settings.reducedMotion) {
    scene.tweens.add({ targets: g, alpha: alpha * 0.6, scale: scale * 1.08, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  return g;
}

/** Cinzel heading in engraved metal. */
export function addHeading(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  size = 34,
  stops?: readonly string[],
): Phaser.GameObjects.Text {
  return paintMetalText(
    scene.add
      .text(x, y, label, { fontFamily: GAME.DISPLAY_FONT, fontSize: `${size}px`, fontStyle: '900', letterSpacing: 2, padding: { x: 8, y: 4 } })
      .setOrigin(0.5),
    stops,
  );
}

export const CRIMSON_METAL = ['#ffe3ee', '#ff8aa4', '#c4163f', '#ff9ab0', '#5a0c24'] as const;

/** Floating embers of light for menus. */
export function addDrift(scene: Phaser.Scene, tint: number[] = [UI_COLORS.crystalCyan, UI_COLORS.gold, 0xffffff]): void {
  if (save.settings.reducedMotion) return;
  scene.add
    .particles(0, 0, TEX.particle, {
      x: { min: 0, max: GAME.WIDTH },
      y: { min: 60, max: GAME.HEIGHT },
      speedY: { min: -18, max: -5 },
      speedX: { min: -6, max: 6 },
      lifespan: 4600,
      advance: 3000,
      frequency: 150,
      maxAliveParticles: 30,
      scale: { start: 0.25, end: 0.8 },
      alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.85 },
      tint,
      blendMode: ADD,
    })
    .setDepth(DEPTH.background + 2);
}
