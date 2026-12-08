import type { CharacterId, ElementType } from '@/types';

export type WallBehavior = 'none' | 'swim' | 'ice-cling' | 'heavy';
export type AbilitySlotKey = 'primary' | 'secondary' | 'dash';

export interface CharacterAbilitySpec {
  id: string;
  slot: AbilitySlotKey;
  name: string;
  description: string;
  element: ElementType;
  cooldownMs: number;
  energyCost: number;
  sfx: string;
  vfxColor: number;
}

export interface CharacterMovementSpec {
  runSpeed: number;
  accel: number;
  decel: number;
  airAccel: number;
  jumpVel: number;
  gravityScale: number;
  maxFall: number;
  wallBehavior: WallBehavior;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  title: string;
  element: ElementType;
  accent: number;
  accentHex: string;
  textureKey: string;
  portraitKey: string;
  hurtSfx: string;
  movement: CharacterMovementSpec;
  abilities: CharacterAbilitySpec[];
}

export const CHARACTER_ORDER: readonly CharacterId[] = ['arin', 'aqua', 'frost', 'ember'] as const;

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  arin: {
    id: 'arin',
    name: 'Arin',
    title: 'Bearer of the First Shard',
    element: 'crystal',
    accent: 0x5ee7ff,
    accentHex: '#5ee7ff',
    textureKey: 'hero-arin',
    portraitKey: 'portrait-arin',
    hurtSfx: 'hurt-crystal',
    movement: {
      runSpeed: 268,
      accel: 2600,
      decel: 3300,
      airAccel: 2100,
      jumpVel: 660,
      gravityScale: 1.0,
      maxFall: 880,
      wallBehavior: 'none',
    },
    abilities: [
      {
        id: 'crystal-dash',
        slot: 'dash',
        name: 'Crystal Dash',
        description: '8-way prism burst with i-frames; recharges on ground or crystal nodes.',
        element: 'crystal',
        cooldownMs: 450,
        energyCost: 0,
        sfx: 'ability-crystal-dash',
        vfxColor: 0x5ee7ff,
      },
    ],
  },
  aqua: {
    id: 'aqua',
    name: 'Aqua',
    title: 'Guardian of Tides',
    element: 'water',
    accent: 0x3fa9ff,
    accentHex: '#3fa9ff',
    textureKey: 'hero-aqua',
    portraitKey: 'portrait-aqua',
    hurtSfx: 'hurt-water',
    movement: {
      runSpeed: 252,
      accel: 2250,
      decel: 2800,
      airAccel: 1850,
      jumpVel: 640,
      gravityScale: 0.84,
      maxFall: 720,
      wallBehavior: 'swim',
    },
    abilities: [
      {
        id: 'tide-pulse',
        slot: 'primary',
        name: 'Tide Pulse',
        description: 'Raise or lower linked water basins, spin water wheels, and douse fire.',
        element: 'water',
        cooldownMs: 900,
        energyCost: 25,
        sfx: 'ability-tide-pulse',
        vfxColor: 0x3fa9ff,
      },
      {
        id: 'bubble-shield',
        slot: 'secondary',
        name: 'Bubble Shield',
        description: 'Blocks one hit or projectile and provides buoyant lift underwater.',
        element: 'water',
        cooldownMs: 3200,
        energyCost: 35,
        sfx: 'ability-bubble-shield',
        vfxColor: 0x7fd8ff,
      },
      {
        id: 'water-glide',
        slot: 'dash',
        name: 'Water Glide',
        description: 'Fluid horizontal surge that cuts effortlessly through currents.',
        element: 'water',
        cooldownMs: 650,
        energyCost: 15,
        sfx: 'ability-water-glide',
        vfxColor: 0x3fa9ff,
      },
    ],
  },
  frost: {
    id: 'frost',
    name: 'Frost',
    title: 'Warden of the Glacier',
    element: 'ice',
    accent: 0xbfefff,
    accentHex: '#bfefff',
    textureKey: 'hero-frost',
    portraitKey: 'portrait-frost',
    hurtSfx: 'hurt-ice',
    movement: {
      runSpeed: 274,
      accel: 2800,
      decel: 2500,
      airAccel: 1950,
      jumpVel: 655,
      gravityScale: 0.98,
      maxFall: 840,
      wallBehavior: 'ice-cling',
    },
    abilities: [
      {
        id: 'freeze-ray',
        slot: 'primary',
        name: 'Freeze Ray',
        description: 'Freezes saws, waterfalls, and enemies for 3 s into solid platforms.',
        element: 'ice',
        cooldownMs: 1100,
        energyCost: 25,
        sfx: 'ability-freeze-ray',
        vfxColor: 0xbfefff,
      },
      {
        id: 'ice-block',
        slot: 'secondary',
        name: 'Ice Block',
        description: 'Conjures a temporary ice step ahead (max 2 active, melts after 4 s).',
        element: 'ice',
        cooldownMs: 1200,
        energyCost: 30,
        sfx: 'ability-ice-block',
        vfxColor: 0xd9f7ff,
      },
      {
        id: 'ice-slide',
        slot: 'dash',
        name: 'Ice Slide',
        description: 'Low-profile skate burst that carries momentum across frozen floors.',
        element: 'ice',
        cooldownMs: 600,
        energyCost: 15,
        sfx: 'ability-ice-slide',
        vfxColor: 0xbfefff,
      },
    ],
  },
  ember: {
    id: 'ember',
    name: 'Ember',
    title: 'Champion of the Forge',
    element: 'fire',
    accent: 0xff7a2f,
    accentHex: '#ff7a2f',
    textureKey: 'hero-ember',
    portraitKey: 'portrait-ember',
    hurtSfx: 'hurt-fire',
    movement: {
      runSpeed: 298,
      accel: 3200,
      decel: 4000,
      airAccel: 2050,
      jumpVel: 735,
      gravityScale: 1.18,
      maxFall: 1050,
      wallBehavior: 'heavy',
    },
    abilities: [
      {
        id: 'fire-blast',
        slot: 'primary',
        name: 'Fire Blast',
        description: 'Searing fireball that shatters cracked obsidian, lights braziers, and burns Umbra.',
        element: 'fire',
        cooldownMs: 750,
        energyCost: 20,
        sfx: 'ability-fire-blast',
        vfxColor: 0xff7a2f,
      },
      {
        id: 'heat-aura',
        slot: 'secondary',
        name: 'Heat Aura',
        description: 'Ignites a 3.5 s thermal mantle allowing safe passage across lava crust.',
        element: 'fire',
        cooldownMs: 2600,
        energyCost: 35,
        sfx: 'ability-heat-aura',
        vfxColor: 0xffb347,
      },
      {
        id: 'flame-dash',
        slot: 'dash',
        name: 'Flame Dash',
        description: 'Blazing horizontal comet dash that incinerates thin ash barriers.',
        element: 'fire',
        cooldownMs: 600,
        energyCost: 15,
        sfx: 'ability-flame-dash',
        vfxColor: 0xff5a36,
      },
    ],
  },
};

export function getCharacter(id?: CharacterId): CharacterConfig {
  return CHARACTERS[id ?? 'arin'] ?? CHARACTERS.arin;
}
