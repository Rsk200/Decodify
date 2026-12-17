import { save } from '@/systems/SaveManager';
import type { CharacterId } from '@/types';

/** Arin's body changes with the story; the other Guardians are already complete. */
export type HeroLook = 'arin' | 'arin-shard' | 'arin-awakened' | Exclude<CharacterId, 'arin'>;

/** Which look a Guardian wears right now, from story progress (or a forced awakening). */
export function heroLook(id: CharacterId, awakened = false): HeroLook {
  if (id !== 'arin') return id;
  if (awakened || save.storySeen.ending) return 'arin-awakened';
  return save.crystalDashUnlocked ? 'arin-shard' : 'arin';
}

export const heroTexture = (look: HeroLook): string => `hero-${look}`;
export const splashTexture = (look: HeroLook): string => `splash-${look}`;
export const portraitTexture = (look: HeroLook): string => `portrait-${look}`;
