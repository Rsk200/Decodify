import Phaser from 'phaser';
// Side-effect import: registers every entity type used by level JSON.
import '@/content';

import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
import { RENDER_SCALE, SOFTWARE_GPU, installHd } from '@/core/hd';
import { BootScene, PreloadScene, TitleScene } from '@/scenes/BootScene';
import { CreditsScene } from '@/scenes/CreditsScene';
import { DeathPromptScene } from '@/scenes/DeathPromptScene';
import { EndingScene } from '@/scenes/EndingScene';
import { GameScene } from '@/scenes/GameScene';
import { HudScene } from '@/scenes/HudScene';
import { LevelSelectScene } from '@/scenes/LevelSelectScene';
import { PauseScene } from '@/scenes/PauseScene';
import { ResultScene } from '@/scenes/ResultScene';
import { SettingsScene } from '@/scenes/SettingsScene';
import { StoryIntroScene } from '@/scenes/StoryIntroScene';
import { UnlockSequenceScene } from '@/scenes/UnlockSequenceScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME.WIDTH * RENDER_SCALE,
  height: GAME.HEIGHT * RENDER_SCALE,
  backgroundColor: '#141228',
  antialias: true,
  roundPixels: false,
  // Without a GPU the multi-texture shader is the bottleneck, so fall back to one texture per batch.
  ...(SOFTWARE_GPU ? { maxTextures: 1 } : {}),
  input: {
    gamepad: true,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: TUNING.gravity },
      debug: false,
    },
  },
  scene: [
    BootScene,
    PreloadScene,
    StoryIntroScene,
    TitleScene,
    LevelSelectScene,
    SettingsScene,
    GameScene,
    HudScene,
    UnlockSequenceScene,
    PauseScene,
    DeathPromptScene,
    ResultScene,
    EndingScene,
    CreditsScene,
  ],
};

installHd();

// Text is rasterised once, so the bundled fonts must be ready first (never wait longer than 2 s).
await Promise.race([
  Promise.all(
    ['900 32px Cinzel', '700 32px Cinzel', '600 16px Rajdhani', '700 16px Rajdhani'].map((f) =>
      document.fonts.load(f),
    ),
  ).catch(() => undefined),
  new Promise((resolve) => setTimeout(resolve, 2000)),
]);

const game = new Phaser.Game(config);

declare global {
  interface Window {
    /** Exposed for Playwright and for poking at the game in devtools. */
    __DECODIFY__?: Phaser.Game;
  }
}

window.__DECODIFY__ = game;

export default game;
