import { describe, expect, it } from 'vitest';
import {
  HEART_OVERFLOW_CRYSTALS,
  LifeModel,
  MAX_LIVES_CAP,
  STARTING_LIVES,
} from '@/models/lifeModel';

describe('LifeModel (§10.1 & §10.2)', () => {
  it('starts every level at 3 lives', () => {
    const life = new LifeModel();
    expect(life.lives).toBe(STARTING_LIVES);
    expect(life.lives).toBe(3);
  });

  it('adds +1 life per Heart Crystal up to cap 5, then converts overflow to +10 crystals', () => {
    const life = new LifeModel();

    const fourth = life.collectHeart();
    expect(fourth).toEqual({ added: true, lives: 4, bonusCrystals: 0 });

    const fifth = life.collectHeart();
    expect(fifth).toEqual({ added: true, lives: MAX_LIVES_CAP, bonusCrystals: 0 });

    const overflow = life.collectHeart();
    expect(overflow).toEqual({
      added: false,
      lives: 5,
      bonusCrystals: HEART_OVERFLOW_CRYSTALS,
    });
  });

  it('decrements lives on lethal and hit damage, and triggers game over at 0', () => {
    const life = new LifeModel(2);

    const lethal = life.applyDamage('lethal');
    expect(lethal.lives).toBe(1);
    expect(lethal.shouldRespawn).toBe(true);
    expect(lethal.isGameOver).toBe(false);

    const fatal = life.applyDamage('hit');
    expect(fatal.lives).toBe(0);
    expect(fatal.isGameOver).toBe(true);
  });

  it('absorbs hit damage cleanly when Aqua Bubble Shield is active, and ignores soft push', () => {
    const life = new LifeModel(3);

    const shielded = life.applyDamage('hit', true);
    expect(shielded.lifeLost).toBe(false);
    expect(shielded.shieldConsumed).toBe(true);
    expect(life.lives).toBe(3);

    const soft = life.applyDamage('soft', false);
    expect(soft.lifeLost).toBe(false);
    expect(soft.knockbackOnly).toBe(true);
    expect(life.lives).toBe(3);
  });
});
