import type Phaser from 'phaser';
import { CREATURES, UMBRA_POSES } from '@/art/manifest';
import { CLIP_FRAMES, type ClipName } from '@/art/rig';
import { HERO_SHEETS } from '@/core/textures';

/** Playback rates for every Guardian clip. `-1` loops forever. */
const CLIP_PLAYBACK: Record<ClipName, { rate: number; repeat: number }> = {
  idle: { rate: 9, repeat: -1 },
  run: { rate: 18, repeat: -1 },
  jump: { rate: 9, repeat: 0 },
  fall: { rate: 8, repeat: -1 },
  land: { rate: 18, repeat: 0 },
  dash: { rate: 16, repeat: -1 },
  strike1: { rate: 22, repeat: 0 },
  strike2: { rate: 22, repeat: 0 },
  cast: { rate: 16, repeat: 0 },
  hurt: { rate: 1, repeat: 0 },
  wall: { rate: 1, repeat: 0 },
  heroic: { rate: 1, repeat: 0 },
};

/**
 * Registers `<look>-<clip>` for every Guardian look (`arin-run`, `arin-shard-dash`, …),
 * the enemies (`<id>-move`, `sentinel-attack`), keepers, Pip and Umbra (`umbra-<pose>`).
 */
export function registerAnimations(scene: Phaser.Scene): void {
  for (const tex of Object.keys(HERO_SHEETS)) {
    const look = tex.replace('hero-', '');
    for (const clip of Object.keys(CLIP_FRAMES) as ClipName[]) {
      const { rate, repeat } = CLIP_PLAYBACK[clip];
      create(scene, `${look}-${clip}`, tex, CLIP_FRAMES[clip], rate, repeat);
    }
  }

  for (const [id, c] of Object.entries(CREATURES)) {
    const loop = Array.from({ length: Math.min(6, c.frames) }, (_, i) => i);
    const rate = id.startsWith('npc') ? 5 : id === 'walker' || id === 'sentinel' ? 10 : 9;
    create(scene, `${id}-move`, id, loop, rate, -1);
  }
  create(scene, 'sentinel-attack', 'sentinel', [6, 7, 7, 7], 8, 0);

  const pose = (name: string) => UMBRA_POSES.flatMap((p, i) => (p === name ? [i] : []));
  create(scene, 'umbra-idle', 'umbra', pose('idle'), 8, -1);
  create(scene, 'umbra-open', 'umbra', pose('open'), 7, -1);
  create(scene, 'umbra-windup', 'umbra', pose('windup'), 7, -1);
  create(scene, 'umbra-slash', 'umbra', pose('slash'), 9, 0);
  create(scene, 'umbra-stagger', 'umbra', pose('stagger'), 1, 0);
}

function create(
  scene: Phaser.Scene,
  key: string,
  texture: string,
  frames: number[],
  frameRate: number,
  repeat: number,
): void {
  if (scene.anims.exists(key) || !scene.textures.exists(texture)) return;
  scene.anims.create({ key, frames: frames.map((frame) => ({ key: texture, frame })), frameRate, repeat });
}
