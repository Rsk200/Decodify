import type { HazardSeverity } from '@/types';

export interface HazardRule {
  id: string;
  name: string;
  severity: HazardSeverity;
  telegraphMs: number;
  respawnOnHit: boolean;
  shieldBlockable: boolean;
  description: string;
}

/** Minimum telegraph window required before any dynamic hazard activates (§10.2). */
export const MIN_HAZARD_TELEGRAPH_MS = 250;

export const HAZARD_TABLE: Record<string, HazardRule> = {
  pit: {
    id: 'pit',
    name: 'Bottomless Abyss',
    severity: 'lethal',
    telegraphMs: 0,
    respawnOnHit: true,
    shieldBlockable: false,
    description: 'Lose 1 life and respawn at last activated checkpoint.',
  },
  spike: {
    id: 'spike',
    name: 'Crystal Spikes',
    severity: 'lethal',
    telegraphMs: 0,
    respawnOnHit: true,
    shieldBlockable: false,
    description: 'Lose 1 life and respawn at last activated checkpoint.',
  },
  lava: {
    id: 'lava',
    name: 'Molten Lava',
    severity: 'lethal',
    telegraphMs: 300,
    respawnOnHit: true,
    shieldBlockable: false,
    description: 'Lethal magma; cooled lava crust requires Ember Heat Aura.',
  },
  stalactite: {
    id: 'stalactite',
    name: 'Falling Stalactite',
    severity: 'hit',
    telegraphMs: 420,
    respawnOnHit: false,
    shieldBlockable: true,
    description: 'Shakes with dust for 420 ms before dropping; deals 1 hit.',
  },
  saw: {
    id: 'saw',
    name: 'Runic Frost Saw',
    severity: 'hit',
    telegraphMs: 260,
    respawnOnHit: false,
    shieldBlockable: true,
    description: 'Deals 1 hit unless frozen solid by Frost Freeze Ray.',
  },
  enemy: {
    id: 'enemy',
    name: 'Corrupted Patrol / Projectile',
    severity: 'hit',
    telegraphMs: 300,
    respawnOnHit: false,
    shieldBlockable: true,
    description: 'Deals 1 hit with knockback and 1.2 s invulnerability.',
  },
  firepot: {
    id: 'firepot',
    name: 'Shadow Brazier Jet',
    severity: 'hit',
    telegraphMs: 350,
    respawnOnHit: false,
    shieldBlockable: true,
    description: 'Deals 1 hit until extinguished by Aqua Tide Pulse.',
  },
  wind: {
    id: 'wind',
    name: 'Blizzard Gust / Current',
    severity: 'soft',
    telegraphMs: 450,
    respawnOnHit: false,
    shieldBlockable: false,
    description: 'Applies directional push only; never deducts hearts.',
  },
};
