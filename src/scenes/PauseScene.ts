import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { heroLook } from '@/core/heroLook';
import { CHARACTERS } from '@/models/characters';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId } from '@/types';
import { Button } from '@/ui/Button';
import { audio } from '@/views/audio/AudioView';
import { Panel } from '@/views/ui/components/Panel';
import { addHero } from '@/views/ui/cinema';
import { UI_COLORS } from '@/views/ui/theme';

/**
 * Pause Overlay Scene (§4 & §6.5):
 * Resume | Restart from Checkpoint | Restart Level | Settings | World Map
 */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private buttons: Button[] = [];
  private focusIdx = 0;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId ?? '1-1';
    this.buttons = [];
    this.focusIdx = 0;
    input.clearTransient();
    this.scene.bringToTop();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x090714, 0.78)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    new Panel(this, GAME.WIDTH / 2, GAME.HEIGHT / 2, 360, 368, {
      accent: UI_COLORS.crystalCyan,
      title: 'Paused',
      depth: DEPTH.overlay - 0.5,
    });

    const guardian = gameState.activeCharacter;
    addHero(this, 152, 486, heroLook(guardian), 3.2, { light: CHARACTERS[guardian].accent }).setDepth(DEPTH.overlay - 0.4);
    this.drawMoves(guardian);

    const items: Array<{ label: string; primary?: boolean; action: () => void }> = [
      { label: 'Resume', primary: true, action: () => this.resume() },
      { label: 'Restart Checkpoint', action: () => this.restartCheckpoint() },
      { label: 'Restart Full Stage', action: () => this.restartFull() },
      { label: 'Settings', action: () => this.openSettings() },
      { label: 'World Map', action: () => this.quit() },
    ];

    items.forEach((item, idx) => {
      const btn = new Button(this, GAME.WIDTH / 2, 166 + idx * 54, item.label, {
        width: 268,
        height: 40,
        primary: item.primary,
        onClick: item.action,
      });
      this.buttons.push(btn);
    });

    this.setFocus(0);

    this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 36, '↑↓ select     ENTER confirm     ESC resume     Q map', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#c9c3ea',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay + 2);

    this.input.keyboard?.on('keydown-UP', () => this.setFocus(this.focusIdx - 1));
    this.input.keyboard?.on('keydown-W', () => this.setFocus(this.focusIdx - 1));
    this.input.keyboard?.on('keydown-DOWN', () => this.setFocus(this.focusIdx + 1));
    this.input.keyboard?.on('keydown-S', () => this.setFocus(this.focusIdx + 1));
    this.input.keyboard?.on('keydown-ENTER', () => this.buttons[this.focusIdx]?.trigger());
    this.input.keyboard?.on('keydown-SPACE', () => this.buttons[this.focusIdx]?.trigger());
    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restartCheckpoint());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
  }

  /** What this Guardian can do, with the player's own key bindings. */
  private drawMoves(guardian: CharacterId): void {
    const moves: Array<[string, string]> = [
      [input.glyphFor('strike'), 'Strike combo'],
      ...CHARACTERS[guardian].abilities
        .filter((a) => guardian !== 'arin' || save.crystalDashUnlocked || a.slot !== 'dash')
        .map((a): [string, string] => [input.glyphFor(a.slot), a.name]),
    ];
    const x = 694;
    this.add
      .text(x, 178, CHARACTERS[guardian].name, { fontFamily: GAME.DISPLAY_FONT, fontSize: '24px', fontStyle: 'bold', color: CHARACTERS[guardian].accentHex })
      .setDepth(DEPTH.overlay);
    moves.forEach(([key, label], i) => {
      this.add
        .text(x, 222 + i * 34, key, { fontFamily: GAME.FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffe6a8', backgroundColor: '#1b1730', padding: { x: 8, y: 2 } })
        .setDepth(DEPTH.overlay);
      this.add
        .text(x + 66, 224 + i * 34, label, { fontFamily: GAME.FONT, fontSize: '17px', color: '#ffffff', wordWrap: { width: 180 } })
        .setDepth(DEPTH.overlay);
    });
  }

  private setFocus(idx: number): void {
    if (this.buttons.length === 0) return;
    this.focusIdx = (idx + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((b, i) => b.setFocused(i === this.focusIdx));
    audio.playSfx('ui-hover');
  }

  private resume(): void {
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restartCheckpoint(): void {
    this.scene.stop(SCENES.HUD);
    this.scene.stop(SCENES.GAME);
    this.scene.start(SCENES.GAME, {
      levelId: this.levelId,
      characterId: gameState.activeCharacter,
      fromCheckpoint: true,
    });
  }

  private restartFull(): void {
    gameState.startLevel(this.levelId, gameState.activeCharacter);
    this.scene.stop(SCENES.HUD);
    this.scene.stop(SCENES.GAME);
    this.scene.start(SCENES.GAME, {
      levelId: this.levelId,
      characterId: gameState.activeCharacter,
    });
  }

  private openSettings(): void {
    this.scene.pause();
    this.scene.launch(SCENES.SETTINGS, { overlayOnPause: true });
    this.scene.bringToTop(SCENES.SETTINGS);
  }

  private quit(): void {
    this.scene.stop(SCENES.HUD);
    this.scene.stop(SCENES.GAME);
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
