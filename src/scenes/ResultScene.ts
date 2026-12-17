import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { biomeForTheme } from '@/core/textures';
import { heroLook } from '@/core/heroLook';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { CHARACTERS } from '@/models/characters';
import { DEFAULT_PAR_MS, PAR_MS, rankFor, rankScore, type Rank } from '@/models/rankModel';
import { router } from '@/routes/SceneRouter';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { RunResult } from '@/types';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { CRIMSON_METAL, addBackdrop, addDrift, addHeading, addHero, addLight } from '@/views/ui/cinema';
import { UI_COLORS } from '@/views/ui/theme';

const RANK_METAL: Record<Rank, readonly string[]> = {
  S: ['#ffffff', '#fff1c4', '#ffb52e', '#fff6d8', '#b9782c'],
  A: ['#ffffff', '#bff6ff', '#2fb4e6', '#e6fdff', '#1f5f9a'],
  B: ['#ffffff', '#dccfff', '#8a63e6', '#efe8ff', '#4a2f96'],
  C: ['#ffffff', '#dcdce6', '#8f8ca6', '#f0f0f6', '#55526c'],
};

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

    const hero = level?.character ?? gameState.activeCharacter;
    const accent = complete ? CHARACTERS[hero].accent : UI_COLORS.danger;
    const still = save.settings.reducedMotion;
    addBackdrop(this, biomeForTheme(level?.theme), complete ? 0.42 : 0.72, 240);
    addDrift(this, complete ? undefined : [0xff5a6e, 0x8a2040]);

    addLight(this, 210, 250, accent, 5.6, 0.6);
    const art = addHero(this, 210, 486, heroLook(hero), 3.7, { light: accent });
    if (!still) this.tweens.add({ targets: art, x: { from: 130, to: 210 }, alpha: { from: 0, to: 1 }, duration: 420, ease: 'Cubic.easeOut' });

    const px = 646;
    new Panel(this, px, GAME.HEIGHT / 2 - 4, 540, 450, { accent, depth: DEPTH.overlay - 0.5 });
    addHeading(this, px, 92, complete ? 'STAGE RESTORED' : 'THE LIGHT FLICKERS', 34, complete ? undefined : CRIMSON_METAL).setDepth(DEPTH.overlay);
    this.add
      .text(px, 130, level?.name ?? data.levelId, { fontFamily: GAME.FONT, fontSize: '21px', fontStyle: 'bold', color: '#cfc8ee' })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const rows: Array<[string, number, (n: number) => string]> = complete
      ? [
          ['Crystals', data.coins, (n) => `${n}${data.totalCrystals ? ` / ${data.totalCrystals}` : ''}`],
          ['Secret shard', 0, () => (data.secretFound ? 'Found' : 'Still hidden')],
          ['Time', (data.timeMs ?? 0) / 100, (n) => `${(n / 10).toFixed(1)} s`],
          ['Falls', data.deaths ?? 0, (n) => String(n)],
          ['Best combo', data.bestCombo ?? 0, (n) => `${n} hits`],
          ['Score', data.score, (n) => n.toLocaleString('en-US')],
        ]
      : [
          ['Crystals gathered', data.coins, (n) => String(n)],
          ['Score reached', data.score, (n) => n.toLocaleString('en-US')],
          ['Hearts on retry', 3, (n) => String(n)],
        ];
    const left = px - 226;
    const valueX = complete ? px + 50 : px + 226;
    const values = rows.map(([label, , format], i) => {
      const y = 170 + i * 29;
      this.add
        .text(left, y, label, { fontFamily: GAME.FONT, fontSize: '19px', color: '#b6afdc' })
        .setOrigin(0, 0.5)
        .setDepth(DEPTH.overlay);
      return this.add
        .text(valueX, y, format(0), { fontFamily: GAME.FONT, fontSize: '21px', fontStyle: 'bold', color: '#ffffff' })
        .setOrigin(1, 0.5)
        .setDepth(DEPTH.overlay);
    });
    const fill = (k: number) => values.forEach((v, i) => v.setText(rows[i][2](Math.round(rows[i][1] * k))));
    if (still) fill(1);
    else {
      this.tweens.addCounter({ from: 0, to: 1, duration: 620, ease: 'Cubic.easeOut', onUpdate: (tw) => fill(tw.getValue() ?? 1), onComplete: () => fill(1) });
    }

    if (complete) {
      const rank = rankFor(
        rankScore({
          crystals: data.coins,
          totalCrystals: data.totalCrystals ?? 0,
          secretFound: Boolean(data.secretFound),
          deaths: data.deaths ?? 0,
          timeMs: data.timeMs ?? 0,
          bestCombo: data.bestCombo ?? 0,
          parMs: PAR_MS[data.levelId] ?? DEFAULT_PAR_MS,
        }),
      );
      const rx = px + 158;
      this.add.text(rx, 170, 'Rank', { fontFamily: GAME.FONT, fontSize: '19px', color: '#b6afdc' }).setOrigin(0.5).setDepth(DEPTH.overlay);
      const halo = addLight(this, rx, 244, rank === 'S' ? 0xffb52e : accent, 2, 0.6).setDepth(DEPTH.overlay);
      const medal = addHeading(this, rx, 242, rank, 118, RANK_METAL[rank]).setDepth(DEPTH.overlay + 1);
      if (!still) {
        medal.setAlpha(0);
        halo.setVisible(false);
        this.tweens.add({
          targets: medal,
          scale: { from: 2.6, to: 1 },
          alpha: { from: 0, to: 1 },
          duration: 240,
          delay: 640,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            halo.setVisible(true);
            audio.playSfx(rank === 'S' ? 'unlock-fanfare' : 'clang');
            this.cameras.main.shake(120, 0.003);
          },
        });
      }
      if (best) {
        this.add
          .text(px, 350, `Personal best     ${best.coins} crystals     ${best.score.toLocaleString('en-US')} points`, { fontFamily: GAME.FONT, fontSize: '16px', color: '#b6afdc' })
          .setOrigin(0.5)
          .setDepth(DEPTH.overlay);
      }
    }

    if (complete && data.victoryEnding) {
      this.buttons.push(
        new Button(this, px, 398, 'Witness the Reunion', {
          primary: true,
          onClick: () => router.transitionTo(this, SCENES.ENDING, undefined, 'crystal-shard', 180),
        }),
      );
      this.buttons.push(
        new Button(this, px, 448, 'World Map', {
          onClick: () => this.toSelect(),
        }),
      );
    } else if (complete && next) {
      this.buttons.push(
        new Button(this, px, 398, `Next: ${next.name}`, {
          primary: true,
          onClick: () => this.startNext(next.id),
        }),
      );
      this.buttons.push(
        new Button(this, px, 448, 'World Map', {
          onClick: () => this.toSelect(),
        }),
      );
    } else {
      this.buttons.push(
        new Button(this, px, 398, complete ? 'World Map' : 'Try again', {
          primary: true,
          onClick: () => (complete ? this.toSelect() : this.retry()),
        }),
      );
      this.buttons.push(
        new Button(this, px, 448, complete ? 'Replay Stage' : 'World Map', {
          onClick: () => (complete ? this.retry() : this.toSelect()),
        }),
      );
    }

    this.setFocus(0);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 18,
        complete && (next || data.victoryEnding)
          ? 'ENTER continue     R retry     ESC world map'
          : 'ENTER confirm     R retry     ESC world map',
        { fontFamily: GAME.FONT, fontSize: '15px', color: '#c9c3ea' },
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
