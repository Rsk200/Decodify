import type { HazardSeverity } from '@/types';

export const STARTING_LIVES = 3;
export const MAX_LIVES_CAP = 5;
export const HEART_OVERFLOW_CRYSTALS = 10;

export interface HeartPickupOutcome {
  added: boolean;
  lives: number;
  bonusCrystals: number;
}

export interface DamageOutcome {
  lives: number;
  lifeLost: boolean;
  shieldConsumed: boolean;
  shouldRespawn: boolean;
  isGameOver: boolean;
  knockbackOnly: boolean;
}

/**
 * Pure domain model for player lives, heart cap (§10.1), and hazard damage (§10.2).
 */
export class LifeModel {
  private _lives = STARTING_LIVES;
  readonly maxCap = MAX_LIVES_CAP;

  constructor(initialLives = STARTING_LIVES) {
    this._lives = Math.max(0, Math.min(this.maxCap, initialLives));
  }

  get lives(): number {
    return this._lives;
  }

  resetForLevel(): number {
    this._lives = STARTING_LIVES;
    return this._lives;
  }

  /**
   * Heart Crystal pickup (§10.1):
   * Adds +1 life up to cap 5; at cap 5 converts cleanly into +10 crystals.
   */
  collectHeart(): HeartPickupOutcome {
    if (this._lives < this.maxCap) {
      this._lives += 1;
      return { added: true, lives: this._lives, bonusCrystals: 0 };
    }
    return {
      added: false,
      lives: this._lives,
      bonusCrystals: HEART_OVERFLOW_CRYSTALS,
    };
  }

  /**
   * Apply damage according to the §10.2 damage table.
   */
  applyDamage(severity: HazardSeverity, hasBubbleShield = false): DamageOutcome {
    if (severity === 'soft') {
      return {
        lives: this._lives,
        lifeLost: false,
        shieldConsumed: false,
        shouldRespawn: false,
        isGameOver: false,
        knockbackOnly: true,
      };
    }

    if (severity === 'hit' && hasBubbleShield) {
      return {
        lives: this._lives,
        lifeLost: false,
        shieldConsumed: true,
        shouldRespawn: false,
        isGameOver: false,
        knockbackOnly: true,
      };
    }

    this._lives = Math.max(0, this._lives - 1);
    const isGameOver = this._lives === 0;
    return {
      lives: this._lives,
      lifeLost: true,
      shieldConsumed: false,
      shouldRespawn: severity === 'lethal' && !isGameOver,
      isGameOver,
      knockbackOnly: false,
    };
  }
}
