import { Player } from '@/entities/Player';
import type { GameScene } from '@/scenes/GameScene';
import type { CharacterId } from '@/types';

export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero-arin',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

/** Factory creating the multi-Guardian FSM Player controller. */
export function createPlayer(
  scene: GameScene,
  x: number,
  y: number,
  characterId: CharacterId = 'arin',
): Player {
  return new Player(scene, x, y, PLAYER_SPEC, characterId);
}
