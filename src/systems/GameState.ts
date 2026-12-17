import { bus } from '@/core/EventBus';
import { ComboModel } from '@/models/comboModel';
import {
  LifeModel,
  MAX_LIVES_CAP,
  STARTING_LIVES,
  type DamageOutcome,
  type HeartPickupOutcome,
} from '@/models/lifeModel';
import type { CharacterId, HazardSeverity } from '@/types';

/**
 * Run state that survives scene restarts and respawns within a level:
 * lives (3 start, cap 5), crystals (aliased as `coins` for HUD/E2E compatibility),
 * secrets, score, active Guardian, and collected pickup IDs (so crystals never re-grind after checkpoint respawn).
 */
class GameState {
  private lifeModel = new LifeModel(STARTING_LIVES);

  /** Total crystals collected across the run (kept as `coins` for starter compatibility). */
  coins = 0;
  score = 0;
  /** Crystals collected in the current level. */
  levelCoins = 0;
  totalLevelCrystals = 0;
  secretFoundInLevel = false;
  levelDeaths = 0;
  readonly combo = new ComboModel();
  levelElapsedMs = 0;
  currentLevelId = '';
  activeCharacter: CharacterId = 'arin';

  /** Set of `"x,y"` keys for pickups already collected in the current level attempt. */
  collectedKeys = new Set<string>();
  /** Last activated checkpoint index in the current level (-1 = playerStart). */
  activeCheckpointIndex = -1;

  get lives(): number {
    return this.lifeModel.lives;
  }

  set lives(v: number) {
    this.lifeModel = new LifeModel(v);
  }

  get maxLives(): number {
    return MAX_LIVES_CAP;
  }

  startRun(levelId: string, character: CharacterId = 'arin'): void {
    this.coins = 0;
    this.score = 0;
    this.startLevel(levelId, character);
  }

  /** Every level starts at 3 lives (§10.1), resetting per-level checkpoint & pickup state. */
  startLevel(levelId: string, character?: CharacterId): void {
    this.currentLevelId = levelId;
    if (character) this.activeCharacter = character;
    this.lifeModel.resetForLevel();
    this.levelCoins = 0;
    this.totalLevelCrystals = 0;
    this.secretFoundInLevel = false;
    this.levelDeaths = 0;
    this.levelElapsedMs = 0;
    this.activeCheckpointIndex = -1;
    this.collectedKeys.clear();
    this.combo.reset();
  }

  setCharacter(character: CharacterId): void {
    this.activeCharacter = character;
    bus.emit('character:changed', { characterId: character });
  }

  addCoin(amount = 1): void {
    this.coins += amount;
    this.levelCoins += amount;
    this.addScore(amount * 10);
    bus.emit('coins:changed', { coins: this.coins, delta: amount });
  }

  collectHeart(): HeartPickupOutcome {
    const out = this.lifeModel.collectHeart();
    if (out.added) {
      this.addScore(50);
      bus.emit('lives:changed', { lives: out.lives, maxLives: MAX_LIVES_CAP, delta: 1 });
      bus.emit('toast', { text: `Heart Crystal! (${out.lives}/${MAX_LIVES_CAP} Hearts)`, accent: 0xff5a6e });
    } else {
      this.addCoin(out.bonusCrystals);
      bus.emit('toast', {
        text: `Max lives (${MAX_LIVES_CAP}) · +${out.bonusCrystals} Crystals!`,
        accent: 0x5ee7ff,
      });
    }
    return out;
  }

  collectSecret(levelId: string): void {
    this.secretFoundInLevel = true;
    this.addScore(250);
    bus.emit('secret:found', { levelId });
    bus.emit('toast', { text: 'Secret Core Fragment Discovered!', accent: 0xffd36b });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  applyHazardDamage(severity: HazardSeverity, hasBubbleShield = false): DamageOutcome {
    const out = this.lifeModel.applyDamage(severity, hasBubbleShield);
    if (out.lifeLost) {
      if (severity === 'lethal' || out.isGameOver) {
        this.levelDeaths += 1;
      }
      bus.emit('lives:changed', { lives: out.lives, maxLives: MAX_LIVES_CAP, delta: -1 });
    }
    return out;
  }

  /** Backward-compatible helper returning true when lives remain > 0. */
  loseLife(): boolean {
    const out = this.applyHazardDamage('hit', false);
    return !out.isGameOver;
  }

  tickLevelTime(deltaMs: number): void {
    if (deltaMs > 0) this.levelElapsedMs += deltaMs;
  }

  reset(): void {
    this.lifeModel.resetForLevel();
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.totalLevelCrystals = 0;
    this.secretFoundInLevel = false;
    this.levelDeaths = 0;
    this.levelElapsedMs = 0;
    this.currentLevelId = '';
    this.activeCheckpointIndex = -1;
    this.collectedKeys.clear();
  }
}

export const gameState = new GameState();
