import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { save } from '@/systems/SaveManager';
import { UI_COLORS } from '@/views/ui/theme';

export type TransitionStyle = 'fade' | 'iris' | 'crystal-shard';

/**
 * Centralized Route & Transition Coordinator (`src/routes/SceneRouter.ts`).
 *
 * Enforces §4 rules:
 *  - Every scene transition runs <= 350 ms (default 220 ms; 90 ms in reduced motion).
 *  - Input is locked during transition and released automatically on entry.
 *  - Prevents duplicate scene starts when a player double-taps Enter/Click.
 */
class SceneRouter {
  private activeScenesInFlight = new Set<string>();

  transitionTo(
    scene: Phaser.Scene,
    targetKey: string,
    data?: object,
    style: TransitionStyle = 'crystal-shard',
    durationMs = 210,
  ): boolean {
    const sourceKey = scene.scene.key;
    if (this.activeScenesInFlight.has(sourceKey)) return false;
    this.activeScenesInFlight.add(sourceKey);

    if (scene.input) scene.input.enabled = false;

    const reduced = save.settings.reducedMotion;
    const clampedMs = Math.min(340, reduced ? 80 : durationMs);

    const finish = () => {
      this.activeScenesInFlight.delete(sourceKey);
      if (scene.input) scene.input.enabled = true;
      scene.scene.start(targetKey, data);
    };

    scene.events.once('shutdown', () => {
      this.activeScenesInFlight.delete(sourceKey);
    });

    if (clampedMs <= 20) {
      finish();
      return true;
    }

    if (style === 'fade' || reduced) {
      const overlay = scene.add
        .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI_COLORS.bgBase, 0)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(DEPTH.transition);

      scene.tweens.add({
        targets: overlay,
        alpha: 1,
        duration: clampedMs,
        ease: 'Sine.easeInOut',
        onComplete: finish,
      });
      return true;
    }

    if (style === 'iris') {
      const circle = scene.add
        .circle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 12, UI_COLORS.bgBase, 1)
        .setScrollFactor(0)
        .setDepth(DEPTH.transition);

      scene.tweens.add({
        targets: circle,
        scale: 52,
        duration: clampedMs,
        ease: 'Cubic.easeIn',
        onComplete: finish,
      });
      return true;
    }

    // Crystal-shard diagonal curtain wipe
    const cols = 6;
    const colW = Math.ceil(GAME.WIDTH / cols) + 4;
    let completed = 0;
    for (let i = 0; i < cols; i++) {
      const shard = scene.add
        .rectangle(i * (GAME.WIDTH / cols) + colW / 2, -GAME.HEIGHT / 2, colW, GAME.HEIGHT + 24, UI_COLORS.bgBase, 1)
        .setScrollFactor(0)
        .setDepth(DEPTH.transition)
        .setStrokeStyle(1, UI_COLORS.crystalCyan, 0.35);

      scene.tweens.add({
        targets: shard,
        y: GAME.HEIGHT / 2,
        duration: Math.max(100, clampedMs - i * 16),
        delay: i * 16,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          completed += 1;
          if (completed === cols) finish();
        },
      });
    }

    return true;
  }

  /** Smooth entrance reveal called optionally inside a scene's `create()`. */
  revealIn(scene: Phaser.Scene, durationMs = 180): void {
    if (scene.input) scene.input.enabled = true;
    const ms = save.settings.reducedMotion ? 60 : Math.min(260, durationMs);
    const curtain = scene.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, UI_COLORS.bgBase, 1)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.transition);

    scene.tweens.add({
      targets: curtain,
      alpha: 0,
      duration: ms,
      ease: 'Sine.easeOut',
      onComplete: () => curtain.destroy(),
    });
  }
}

export const router = new SceneRouter();
