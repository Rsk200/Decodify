import { describe, expect, it } from 'vitest';
import { HINT_COOLDOWN_MS, HINT_TIME_TRIGGER_MS, HintEscalationModel } from '@/models/hints';

describe('HintEscalationModel — Pip Adaptive Hint Director (§11)', () => {
  it('fires after 2 deaths since checkpoint, enforces 45s cooldown, and escalates tiers without repeating', () => {
    const hints = new HintEscalationModel();

    // 1 death is not enough
    expect(
      hints.evaluate({
        nowMs: 10_000,
        enabled: true,
        levelId: '1-3',
        zoneId: 'start',
        characterId: 'aqua',
        sectionDeaths: 1,
        sectionElapsedMs: 5_000,
      }),
    ).toBeNull();

    // 2 deaths triggers Tier 1 Nudge for Aqua
    const tier1 = hints.evaluate({
      nowMs: 12_000,
      enabled: true,
      levelId: '1-3',
      zoneId: 'start',
      characterId: 'aqua',
      sectionDeaths: 2,
      sectionElapsedMs: 10_000,
    });
    expect(tier1).not.toBeNull();
    expect(tier1?.tier).toBe(1);
    expect(tier1?.text).toContain('Aqua');

    // Within 45 s cooldown -> suppressed even with more deaths
    expect(
      hints.evaluate({
        nowMs: 30_000,
        enabled: true,
        levelId: '1-3',
        zoneId: 'start',
        characterId: 'aqua',
        sectionDeaths: 4,
        sectionElapsedMs: 28_000,
      }),
    ).toBeNull();

    // After cooldown + 2 additional deaths -> escalates to Tier 2 Direction with non-duplicate wording
    const tier2 = hints.evaluate({
      nowMs: 12_000 + HINT_COOLDOWN_MS + 500,
      enabled: true,
      levelId: '1-3',
      zoneId: 'start',
      characterId: 'aqua',
      sectionDeaths: 4,
      sectionElapsedMs: 58_000,
    });
    expect(tier2?.tier).toBe(2);
    expect(tier2?.text).not.toBe(tier1?.text);
  });

  it('triggers on 90s section dwell time and respects the Settings disable toggle', () => {
    const hints = new HintEscalationModel();

    expect(
      hints.evaluate({
        nowMs: 100_000,
        enabled: false,
        levelId: '1-4',
        zoneId: 'start',
        characterId: 'frost',
        sectionDeaths: 0,
        sectionElapsedMs: HINT_TIME_TRIGGER_MS + 1000,
      }),
    ).toBeNull();

    const byTime = hints.evaluate({
      nowMs: 100_000,
      enabled: true,
      levelId: '1-4',
      zoneId: 'start',
      characterId: 'frost',
      sectionDeaths: 0,
      sectionElapsedMs: HINT_TIME_TRIGGER_MS + 1000,
    });
    expect(byTime?.tier).toBe(1);
  });
});
