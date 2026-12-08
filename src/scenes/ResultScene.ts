import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { router } from '@/routes/SceneRouter';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { RunResult } from '@/types';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { UI_COLORS } from '@/views/ui/theme';

/**
 * Level Complete / Game Over Result Scene (`SCENES.RESULT` — §6.5).
 *
 * Exposes `result` property directly so Playwright E2E `smoke.spec.ts` can verify
 * `scene.result.outcome === 'complete'`.
 */
export class ResultScene extends Phaser.Scene {
  result!: RunResult;
  private buttons: Button[] = [];
  private focusIdx = 0;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    this.buttons = [];
    this.focusIdx = 0;

    router.revealIn(this, 130);

    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    audio.playSfx(complete ? 'level-complete' : 'death');

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI_COLORS.bgBase, 0.98)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    new Panel(this, GAME.WIDTH / 2, GAME.HEIGHT / 2, 540, 412, {
      accent: complete ? UI_COLORS.crystalCyan : UI_COLORS.danger,
      depth: DEPTH.overlay - 0.5,
    });

    this.add
      .text(GAME.WIDTH / 2, 108, complete ? 'STAGE RESTORED' : 'THE LIGHT FLICKERS…', {
        fontFamily: GAME.DISPLAY_FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: complete ? UI_COLORS.goldHex : UI_COLORS.dangerHex,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 150, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: UI_COLORS.textHex,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const timeSec = ((data.timeMs ?? 0) / 1000).toFixed(1);
    const totalCrys = data.totalCrystals ? ` / ${data.totalCrystals}` : '';
    const secretStr = data.secretFound ? '◆ Found!' : '◇ Unfound';

    const statsText = this.add
      .text(GAME.WIDTH / 2, 194, '', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: UI_COLORS.textHex,
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    // Animated stat count-up (§6.5)
    const counter = { t: 0 };
    this.tweens.add({
      targets: counter,
      t: 1,
      duration: 380,
      onUpdate: () => {
        const c = Math.round(data.coins * counter.t);
        const s = Math.round(data.score * counter.t);
        if (complete) {
          statsText.setText(
            [
              `Crystals Collected   ${c}${totalCrys}`,
              `Secret Core Shard    ${secretStr}`,
              `Stage Time           ${timeSec}s`,
              `Deaths               ${data.deaths ?? 0}`,
              `Total Score          ${s}`,
            ].join('\n'),
          );
        } else {
          statsText.setText(
            [
              `Crystals Gathered    ${c}`,
              `Score Reached        ${s}`,
              'All 3 hearts will renew when you retry.',
            ].join('\n'),
          );
        }
      },
    });

    if (complete && best) {
      this.add
        .text(GAME.WIDTH / 2, 336, `Personal Best: ${best.coins} crystals · ${best.score} pts`, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: UI_COLORS.mutedHex,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && data.victoryEnding) {
      this.buttons.push(
        new Button(this, GAME.WIDTH / 2, 384, 'Witness the Reunion »', {
          primary: true,
          onClick: () => router.transitionTo(this, SCENES.ENDING, undefined, 'crystal-shard', 180),
        }),
      );
      this.buttons.push(
        new Button(this, GAME.WIDTH / 2, 434, 'World Map', {
          onClick: () => this.toSelect(),
        }),
      );
    } else if (complete && next) {
      this.buttons.push(
        new Button(this, GAME.WIDTH / 2, 384, `Next: ${next.name}`, {
          primary: true,
          onClick: () => this.startNext(next.id),
        }),
      );
      this.buttons.push(
        new Button(this, GAME.WIDTH / 2, 434, 'World Map', {
          onClick: () => this.toSelect(),
        }),
      );
    } else {
      this.buttons.push(
        new Button(this, GAME.WIDTH / 2, 384, complete ? 'World Map' : 'Retry Stage (3 Hearts)', {
          primary: true,
          onClick: () => (complete ? this.toSelect() : this.retry()),
        }),
      );
      this.buttons.push(
        new Button(this, GAME.WIDTH / 2, 434, complete ? 'Replay Stage' : 'World Map', {
          onClick: () => (complete ? this.retry() : this.toSelect()),
        }),
      );
    }

    this.setFocus(0);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 20,
        complete && (next || data.victoryEnding)
          ? 'ENTER  continue      R  retry      ESC  world map'
          : 'ENTER  confirm      R  retry      ESC  world map',
        { fontFamily: GAME.MONO, fontSize: '12px', color: UI_COLORS.mutedHex },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-UP', () => this.setFocus(this.focusIdx - 1));
    this.input.keyboard?.on('keydown-DOWN', () => this.setFocus(this.focusIdx + 1));
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && data.victoryEnding) {
        router.transitionTo(this, SCENES.ENDING, undefined, 'crystal-shard', 160);
      } else if (complete && next) {
        this.startNext(next.id);
      } else {
        this.buttons[this.focusIdx]?.trigger();
      }
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private setFocus(idx: number): void {
    if (this.buttons.length === 0) return;
    this.focusIdx = (idx + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((b, i) => b.setFocused(i === this.focusIdx));
  }

  private startNext(levelId: string): void {
    const nextDef = getLevel(levelId);
    const nextHero = nextDef?.character ?? 'arin';
    gameState.startLevel(levelId, nextHero);
    router.transitionTo(
      this,
      SCENES.GAME,
      { levelId, characterId: nextHero },
      'crystal-shard',
      90,
    );
  }

  private retry(): void {
    const lvl = getLevel(this.result.levelId);
    const hero = lvl?.character ?? gameState.activeCharacter;
    gameState.startRun(this.result.levelId, hero);
    router.transitionTo(
      this,
      SCENES.GAME,
      { levelId: this.result.levelId, characterId: hero },
      'fade',
      110,
    );
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    router.transitionTo(this, SCENES.LEVEL_SELECT, undefined, 'fade', 130);
  }
}
