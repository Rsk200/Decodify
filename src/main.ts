import Phaser from 'phaser';
// Side-effect import: registers every entity type used by level JSON.
import '@/content';

import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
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
  width: GAME.WIDTH,
  height: GAME.HEIGHT,
  backgroundColor: '#141228',
  pixelArt: true,
  roundPixels: true,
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

const game = new Phaser.Game(config);

declare global {
  interface Window {
    /** Exposed for Playwright and for poking at the game in devtools. */
    __DECODIFY__?: Phaser.Game;
  }
}

window.__DECODIFY__ = game;

export default game;
