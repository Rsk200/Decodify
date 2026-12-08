import Phaser from 'phaser';
import { TEX } from '@/core/textures';
import { CHARACTERS, CHARACTER_ORDER } from '@/models/characters';
import type { PlayerSpec } from '@/content/player';

/**
 * Registers animations for the default player spec, all 4 Guardians,
 * patrol enemies, and Boss Umbra.
 */
export function registerAnimations(scene: Phaser.Scene, spec: PlayerSpec): void {
  const framesFor = (texKey: string, indices: number[]) =>
    indices.map((frame) => ({ key: texKey, frame }));

  // Default player-* keys preserved for TitleScene & backward compatibility
  create(scene, 'player-idle', framesFor(spec.texture, spec.anims.idle), 3, -1);
  create(scene, 'player-run', framesFor(spec.texture, spec.anims.run), spec.runFrameRate, -1);
  create(scene, 'player-jump', framesFor(spec.texture, spec.anims.jump), 1, 0);
  create(scene, 'player-fall', framesFor(spec.texture, spec.anims.fall), 1, 0);
  create(scene, 'player-hurt', framesFor(spec.texture, spec.anims.hurt), 1, 0);

  // Per-Guardian animation sets
  for (const id of CHARACTER_ORDER) {
    const tex = CHARACTERS[id].textureKey;
    create(scene, `${id}-idle`, framesFor(tex, [0, 0, 8, 8, 0, 0, 8, 8, 0, 9]), 4, -1);
    create(scene, `${id}-run`, framesFor(tex, [1, 2, 3, 4]), 12, -1);
    create(scene, `${id}-jump`, framesFor(tex, [5]), 1, 0);
    create(scene, `${id}-fall`, framesFor(tex, [6]), 1, 0);
    create(scene, `${id}-hurt`, framesFor(tex, [7]), 1, 0);
  }

  create(
    scene,
    'walker-walk',
    [
      { key: TEX.walker, frame: 0 },
      { key: TEX.walker, frame: 1 },
    ],
    6,
    -1,
  );

  create(
    scene,
    'umbra-idle',
    [
      { key: TEX.umbra, frame: 0 },
      { key: TEX.umbra, frame: 1 },
    ],
    4,
    -1,
  );

  create(
    scene,
    'umbra-vulnerable',
    [
      { key: TEX.umbra, frame: 2 },
      { key: TEX.umbra, frame: 3 },
    ],
    6,
    -1,
  );
}

function create(
  scene: Phaser.Scene,
  key: string,
  frames: Phaser.Types.Animations.AnimationFrame[],
  frameRate: number,
  repeat: number,
): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({ key, frames, frameRate, repeat });
}
