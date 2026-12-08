import { describe, expect, it } from 'vitest';
import { migrateSaveData } from '@/models/saveModel';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const ALL = ['1-1', '1-2', '1-3', '1-4', '1-5'];

describe('Judge Mode toggle', () => {
  it('U turns it on and unlocks everything', () => {
    const save = new SaveManager(memoryStorage());
    expect(save.judgeModeActive).toBe(false);
    expect(save.enableJudgeMode(ALL)).toBe(true);
    expect(save.judgeModeActive).toBe(true);
    expect(save.snapshot.unlockedLevels).toEqual(ALL);
    expect(save.isCharacterUnlocked('ember')).toBe(true);
    expect(save.crystalDashUnlocked).toBe(true);
  });

  it('Ctrl+U turns it off and restores real progress, keeping new settings', () => {
    const save = new SaveManager(memoryStorage());
    save.unlock('1-2');
    save.enableJudgeMode(ALL);
    save.updateSettings({ controlSensitivity: 1.6 });

    expect(save.disableJudgeMode()).toBe(true);
    expect(save.judgeModeActive).toBe(false);
    expect(save.snapshot.unlockedLevels).toEqual(['1-1', '1-2']);
    expect(save.isCharacterUnlocked('ember')).toBe(false);
    expect(save.crystalDashUnlocked).toBe(false);
    expect(save.settings.controlSensitivity).toBe(1.6);
  });

  it('survives a reload while on, and is a no-op when already off', () => {
    const storage = memoryStorage();
    new SaveManager(storage).enableJudgeMode(ALL);
    const reloaded = new SaveManager(storage);
    expect(reloaded.judgeModeActive).toBe(true);
    expect(reloaded.disableJudgeMode()).toBe(true);
    expect(reloaded.disableJudgeMode()).toBe(false);
    expect(reloaded.snapshot.unlockedLevels).toEqual(['1-1']);
  });
});

describe('sensitivity settings', () => {
  it('defaults and clamps invalid stored values', () => {
    const migrated = migrateSaveData({
      version: 2,
      settings: { controlSensitivity: 99, stickDeadzone: 'x', deathAction: 'nope' },
    });
    expect(migrated.settings.controlSensitivity).toBe(2);
    expect(migrated.settings.stickDeadzone).toBe(0.3);
    expect(migrated.settings.cameraSensitivity).toBe(1);
    expect(migrated.settings.deathAction).toBe('ask');
  });
});
