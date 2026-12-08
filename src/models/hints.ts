import type { CharacterId } from '@/types';

export interface AuthoredHintSet {
  levelId: string;
  zoneId: string;
  characterId: CharacterId | 'any';
  nudge: string;
  direction: string;
  show: string;
}

export const HINT_DEATH_TRIGGER = 2;
export const HINT_TIME_TRIGGER_MS = 90_000;
export const HINT_COOLDOWN_MS = 45_000;

export const AUTHORED_HINTS: readonly AuthoredHintSet[] = [
  // L1 — The Forgotten Forest
  {
    levelId: '1-1',
    zoneId: 'start',
    characterId: 'arin',
    nudge: 'Hold Jump a breath longer to clear taller ledges.',
    direction: 'Tap Space for short hops, or hold Space for full height.',
    show: 'Pip points to the spring pad ahead—bounce on it to reach the high arch!',
  },
  {
    levelId: '1-1',
    zoneId: 'mid',
    characterId: 'arin',
    nudge: 'Moving platforms carry your momentum—wait for the inward swing.',
    direction: 'Land on top of patrolling walkers to bounce across the wide gap.',
    show: 'Ride this wooden lift across the thorns toward the checkpoint shrine.',
  },
  {
    levelId: '1-1',
    zoneId: 'end',
    characterId: 'arin',
    nudge: 'Those old vine planks tremble the moment you touch them!',
    direction: 'Keep sprinting right across the crumbling bridge without stopping.',
    show: 'Sprint straight across these vine planks to reach the Core Shard goal!',
  },
  // L2 — Crystal Caverns
  {
    levelId: '1-2',
    zoneId: 'start',
    characterId: 'arin',
    nudge: 'Watch the ceiling dust—loose stalactites shake before they fall.',
    direction: 'Step forward to bait the stalactite, pause, then run past safely.',
    show: 'Touch the glowing Crystal Shrine ahead to awaken your Crystal Dash!',
  },
  {
    levelId: '1-2',
    zoneId: 'mid',
    characterId: 'arin',
    nudge: 'Those floating prism crystals hum with dash energy…',
    direction: 'Press Shift in mid-air to Crystal Dash through the floating crystal.',
    show: 'Dash straight through this prism node—it refills your dash in mid-air!',
  },
  {
    levelId: '1-2',
    zoneId: 'end',
    characterId: 'arin',
    nudge: 'Aqua’s crystal cage resonates with the three surrounding nodes.',
    direction: 'Crystal Dash (Shift) into each resonance crystal to shatter the seal.',
    show: 'Dash into this glowing resonance crystal to free Aqua!',
  },
  // L3 — Sunken Aqueduct
  {
    levelId: '1-3',
    zoneId: 'start',
    characterId: 'aqua',
    nudge: 'The basin valves shimmer with Aqua’s crest…',
    direction: 'Press E near the aqueduct basin to cast Tide Pulse and raise the water.',
    show: 'Use Tide Pulse (E) right here to flood the channel and swim upward!',
  },
  {
    levelId: '1-3',
    zoneId: 'mid',
    characterId: 'aqua',
    nudge: 'Spitting scale-fish guard the current ahead.',
    direction: 'Press Q for Bubble Shield to block a dart and float gently upward.',
    show: 'Cast Tide Pulse (E) on this fire-pot and water wheel to clear the gate!',
  },
  {
    levelId: '1-3',
    zoneId: 'end',
    characterId: 'aqua',
    nudge: 'Raise the water to lift the raft, then lower it once across!',
    direction: 'Toggle Tide Pulse (E) twice—up to cross, down to open the lower sluice.',
    show: 'Pulse this floodgate valve (E) to thaw Frost’s frozen heart!',
  },
  // L4 — Frozen Citadel
  {
    levelId: '1-4',
    zoneId: 'start',
    characterId: 'frost',
    nudge: 'Spinning saws and cascades gleam with frost-ready runes…',
    direction: 'Press E to fire Freeze Ray—frozen waterfalls and saws become platforms!',
    show: 'Freeze this cascade with E, then jump onto the solid ice column!',
  },
  {
    levelId: '1-4',
    zoneId: 'mid',
    characterId: 'frost',
    nudge: 'The ledge is just out of jump reach—make your own footing.',
    direction: 'Press Q to conjure up to two temporary Ice Blocks in mid-air.',
    show: 'Place an Ice Block (Q) here, then Freeze Ray (E) the moving saw mid-arc!',
  },
  {
    levelId: '1-4',
    zoneId: 'end',
    characterId: 'frost',
    nudge: 'Watch the snow streaks before a blizzard gust sweeps the bridge.',
    direction: 'Use Ice Slide (Shift) or cling to ice walls when the wind settles.',
    show: 'Strike the glacial seal with Freeze Ray (E) while Ember sparks inside!',
  },
  // L5 — The King's Inferno
  {
    levelId: '1-5',
    zoneId: 'start',
    characterId: 'ember',
    nudge: 'Cracked obsidian walls glow orange along their seams…',
    direction: 'Press E to launch Fire Blast and shatter cracked obsidian or light braziers.',
    show: 'Hit this cracked obsidian gate and unlit brazier with Fire Blast (E)!',
  },
  {
    levelId: '1-5',
    zoneId: 'mid',
    characterId: 'ember',
    nudge: 'Cooled lava crust burns bare boots, and thin ash walls block the run.',
    direction: 'Activate Heat Aura (Q) before stepping on lava crust, and Flame Dash (Shift) ash walls.',
    show: 'Spark Heat Aura (Q) here, cross the crust, and Flame Dash (Shift) the barrier!',
  },
  {
    levelId: '1-5',
    zoneId: 'boss',
    characterId: 'any',
    nudge: 'Umbra’s shadow cloak drops right after his telegraphed blade sweep.',
    direction: 'Strike his glowing core with Fire Blast (E), and call Guardians with 1, 2, 3 in Phase 3!',
    show: 'Wait for Umbra’s core flare, fire E, and press 1–3 when allies rally!',
  },
  // Universal character fallbacks
  {
    levelId: '*',
    zoneId: '*',
    characterId: 'arin',
    nudge: 'Look for crystal breadcrumbs marking the safest jump arc.',
    direction: 'Hold Space for taller jumps and press Shift to Crystal Dash once unlocked.',
    show: 'Follow Pip toward the glowing crystal path ahead!',
  },
  {
    levelId: '*',
    zoneId: '*',
    characterId: 'aqua',
    nudge: 'Water basins and fire-pots answer Aqua’s Tide Pulse.',
    direction: 'Press E for Tide Pulse, Q for Bubble Shield, and Shift to Water Glide.',
    show: 'Try Tide Pulse (E) on the nearest blue water mechanism!',
  },
  {
    levelId: '*',
    zoneId: '*',
    characterId: 'frost',
    nudge: 'Hazards rimmed in pale blue can be frozen solid.',
    direction: 'Press E for Freeze Ray (3 s platform) and Q to place an Ice Block.',
    show: 'Aim Freeze Ray (E) or place an Ice Block (Q) to bridge this gap!',
  },
  {
    levelId: '*',
    zoneId: '*',
    characterId: 'ember',
    nudge: 'Orange seams and braziers react to Ember’s flame.',
    direction: 'Press E for Fire Blast, Q for Heat Aura on crust, and Shift to Flame Dash.',
    show: 'Blast the orange-marked obstacle ahead with Fire Blast (E)!',
  },
];

export interface TriggeredHint {
  tier: 1 | 2 | 3;
  text: string;
  zoneId: string;
}

/**
 * Pure domain state machine for Pip's Adaptive Hint Director (§11).
 * Testable in plain Node without Phaser.
 */
export class HintEscalationModel {
  private tierByZone = new Map<string, 0 | 1 | 2 | 3>();
  private lastShownAtMs = -Infinity;
  private lastShownText = '';
  private lastTriggeredDeathCount = 0;
  private lastTriggeredTimeBracket = 0;

  resetForCheckpoint(): void {
    this.lastTriggeredDeathCount = 0;
    this.lastTriggeredTimeBracket = 0;
  }

  lookupHintSet(levelId: string, zoneId: string, characterId: CharacterId): AuthoredHintSet {
    return (
      AUTHORED_HINTS.find(
        (h) => h.levelId === levelId && h.zoneId === zoneId && h.characterId === characterId,
      ) ??
      AUTHORED_HINTS.find(
        (h) => h.levelId === levelId && h.zoneId === zoneId && h.characterId === 'any',
      ) ??
      AUTHORED_HINTS.find(
        (h) => h.levelId === levelId && h.characterId === characterId,
      ) ??
      AUTHORED_HINTS.find(
        (h) => h.levelId === '*' && h.characterId === characterId,
      ) ??
      AUTHORED_HINTS[AUTHORED_HINTS.length - 1]
    );
  }

  /**
   * Evaluate whether Pip should offer a hint right now.
   */
  evaluate(params: {
    nowMs: number;
    enabled: boolean;
    levelId: string;
    zoneId: string;
    characterId: CharacterId;
    sectionDeaths: number;
    sectionElapsedMs: number;
  }): TriggeredHint | null {
    if (!params.enabled) return null;
    if (params.nowMs - this.lastShownAtMs < HINT_COOLDOWN_MS) return null;

    const deathTriggered =
      params.sectionDeaths >= HINT_DEATH_TRIGGER &&
      params.sectionDeaths >= this.lastTriggeredDeathCount + HINT_DEATH_TRIGGER;
    const timeBracket = Math.floor(params.sectionElapsedMs / HINT_TIME_TRIGGER_MS);
    const timeTriggered = timeBracket >= 1 && timeBracket > this.lastTriggeredTimeBracket;

    if (!deathTriggered && !timeTriggered) return null;

    const zoneKey = `${params.levelId}:${params.zoneId}:${params.characterId}`;
    const prevTier = this.tierByZone.get(zoneKey) ?? 0;
    const nextTier = (Math.min(3, prevTier + 1) as 1 | 2 | 3);

    const set = this.lookupHintSet(params.levelId, params.zoneId, params.characterId);
    const candidates: Array<{ tier: 1 | 2 | 3; text: string }> = [
      { tier: 1, text: set.nudge },
      { tier: 2, text: set.direction },
      { tier: 3, text: set.show },
    ];

    let chosen = candidates[nextTier - 1];
    // Never emit the exact same hint twice in a row (§11).
    if (chosen.text === this.lastShownText) {
      const alt = candidates.find((c) => c.text !== this.lastShownText);
      if (!alt) return null;
      chosen = alt;
    }

    this.tierByZone.set(zoneKey, chosen.tier);
    this.lastShownAtMs = params.nowMs;
    this.lastShownText = chosen.text;
    if (deathTriggered) this.lastTriggeredDeathCount = params.sectionDeaths;
    if (timeTriggered) this.lastTriggeredTimeBracket = timeBracket;

    return {
      tier: chosen.tier,
      text: chosen.text,
      zoneId: params.zoneId,
    };
  }
}
