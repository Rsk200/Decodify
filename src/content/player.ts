import { CREATURES } from '@/art/manifest';
import { HERO_FRAME } from '@/art/rig';
import { Player } from '@/entities/Player';
import type { GameScene } from '@/scenes/GameScene';
import type { CharacterId } from '@/types';

/** Physics box shared by every Guardian, measured inside the sprite frame. */
export interface PlayerSpec {
  /** Distance from the sprite position to the soles of the feet. */
  footDrop: number;
  body: { width: number; height: number };
}

export const PLAYER_SPEC: PlayerSpec = {
  footDrop: 15,
  body: { width: 18, height: 44 },
};

/** Vertical origin that puts `footDrop` pixels between the sprite position and its feet. */
export const HERO_ORIGIN_Y = (HERO_FRAME.feetY - PLAYER_SPEC.footDrop) / HERO_FRAME.h;

/** Origin for a ground creature whose position is the centre of the tile it stands in. */
export function creatureOrigin(id: keyof typeof CREATURES, footDrop = 16): [number, number] {
  const c = CREATURES[id];
  return [c.ox / c.w, (c.oy - footDrop) / c.h];
}

/** Factory creating the multi-Guardian FSM Player controller. */
export function createPlayer(
  scene: GameScene,
  x: number,
  y: number,
  characterId: CharacterId = 'arin',
): Player {
  return new Player(scene, x, y, characterId);
}
