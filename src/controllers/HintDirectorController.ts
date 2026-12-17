import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { aiController } from '@/controllers/AiController';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { CheckpointModel } from '@/models/checkpointModel';
import { HintEscalationModel } from '@/models/hints';
import { save } from '@/systems/SaveManager';
import type { CharacterId, LevelDef } from '@/types';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Pip Companion & Adaptive Hint Director (`src/controllers/HintDirectorController.ts` — §11):
 *
 *  - Renders Pip floating gently beside the active Guardian
 *  - Tracks deaths & dwell time per checkpoint section + active zone ID
 *  - Emits Tier 1 -> Tier 2 -> Tier 3 hints after 2 deaths or 90 s (>= 45 s cooldown)
 *  - On Tier 3 ("Show"), flies Pip directly to pulse the target puzzle object!
 *  - Optionally fetches an AI-rewritten wording in the background within 1.5 s
 */
export class HintDirectorController {
  private model = new HintEscalationModel();
  private pipSprite: Phaser.GameObjects.Sprite;
  private pipTargetOverride: { x: number; y: number; until: number } | null = null;
  private pulseRing?: Phaser.GameObjects.Arc;

  constructor(
    private scene: GameScene,
    private levelDef: LevelDef,
    private checkpoints: CheckpointModel,
  ) {
    this.pipSprite = scene.add
      .sprite(scene.player.x - 22, scene.player.y - 24, TEX.pip, 0)
      .play('pip-move')
      .setDepth(DEPTH.player + 2)
      .setAlpha(0.92);

    scene.events.once('shutdown', () => {
      this.pipSprite.destroy();
      this.pulseRing?.destroy();
    });
  }

  onCheckpointActivated(): void {
    this.model.resetForCheckpoint();
  }

  onPlayerDeath(worldX: number, worldY: number, nowMs: number): void {
    const zone = this.resolveZone(worldX, worldY);
    bus.emit('player:died', {
      levelId: this.levelDef.id,
      zoneId: zone.id,
      x: worldX,
      y: worldY,
    });
    this.tryEmitHint(zone.id, zone.targetWorld, nowMs);
  }

  update(time: number, delta: number): void {
    const player = this.scene.player;
    if (!player) return;

    this.checkpoints.tickSection(delta);

    // Smooth companion follow (or fly-to-show target during Tier 3 hint)
    let destX = player.x - player.direction * 34;
    let destY = player.y - 48 + Math.sin(time * 0.005) * 4;

    if (this.pipTargetOverride && time < this.pipTargetOverride.until) {
      destX = this.pipTargetOverride.x;
      destY = this.pipTargetOverride.y - 18 + Math.sin(time * 0.01) * 5;
    } else {
      this.pipTargetOverride = null;
    }

    this.pipSprite.x = Phaser.Math.Linear(this.pipSprite.x, destX, Math.min(1, delta / 110));
    this.pipSprite.y = Phaser.Math.Linear(this.pipSprite.y, destY, Math.min(1, delta / 110));

    // Check 90 s section dwell trigger periodically
    if (this.checkpoints.sectionElapsedMs >= 90_000) {
      const zone = this.resolveZone(player.x, player.y);
      this.tryEmitHint(zone.id, zone.targetWorld, time);
    }
  }

  private resolveZone(
    worldX: number,
    worldY: number,
  ): { id: string; targetWorld?: { x: number; y: number } } {
    const tileSize = this.levelDef.tileSize ?? GAME.TILE_SIZE;
    const tx = worldX / tileSize;
    const ty = worldY / tileSize;

    for (const z of this.levelDef.zones ?? []) {
      if (tx >= z.x1 && tx <= z.x2 && ty >= z.y1 && ty <= z.y2) {
        const targetWorld =
          z.targetX != null && z.targetY != null
            ? { x: (z.targetX + 0.5) * tileSize, y: (z.targetY + 0.5) * tileSize }
            : undefined;
        return { id: z.id, targetWorld };
      }
    }

    const ratio = worldX / Math.max(1, this.scene.level.widthPx);
    if (this.levelDef.isBossLevel && ratio > 0.68) return { id: 'boss' };
    if (ratio < 0.34) return { id: 'start' };
    if (ratio < 0.72) return { id: 'mid' };
    return { id: 'end' };
  }

  private tryEmitHint(
    zoneId: string,
    targetWorld: { x: number; y: number } | undefined,
    nowMs: number,
  ): void {
    const characterId: CharacterId = this.scene.player.characterId;
    const triggered = this.model.evaluate({
      nowMs,
      enabled: save.settings.hintsEnabled,
      levelId: this.levelDef.id,
      zoneId,
      characterId,
      sectionDeaths: this.checkpoints.sectionDeaths,
      sectionElapsedMs: this.checkpoints.sectionElapsedMs,
    });

    if (!triggered) return;

    // Emit local authored hint immediately (§11 & §15)
    bus.emit('hint:show', {
      text: triggered.text,
      tier: triggered.tier,
      fromAi: false,
      targetWorld,
    });

    // Tier 3 Show: Pip flies to key puzzle object and pulses a beacon ring (§11)
    const showTarget = targetWorld ?? this.nearestReactivePosition();
    if (triggered.tier === 3 && showTarget) {
      this.pipTargetOverride = {
        x: showTarget.x,
        y: showTarget.y,
        until: nowMs + 4500,
      };
      this.pulseRing?.destroy();
      this.pulseRing = this.scene.add
        .circle(showTarget.x, showTarget.y, 24, 0x000000, 0)
        .setStrokeStyle(3, 0x5ee7ff, 0.95)
        .setDepth(DEPTH.effects + 2);
      this.scene.tweens.add({
        targets: this.pulseRing,
        scale: 1.55,
        alpha: 0,
        duration: 750,
        repeat: 4,
        onComplete: () => this.pulseRing?.destroy(),
      });
    }

    // Optional background AI rewrite within 1.5 s (§11 & §15)
    aiController.requestUpgrade(
      `hint:${this.levelDef.id}:${zoneId}:${characterId}:${triggered.tier}`,
      `Rewrite this platformer hint in Pip the crystal sprite's friendly voice (max 90 chars), keeping the exact mechanic tip: "${triggered.text}"`,
      triggered.text,
      (aiText) => {
        if (this.scene.scene.isActive()) {
          bus.emit('hint:show', {
            text: aiText,
            tier: triggered.tier,
            fromAi: true,
            targetWorld,
          });
        }
      },
      1500,
    );
  }

  private nearestReactivePosition(): { x: number; y: number } | undefined {
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    let best: { x: number; y: number } | undefined;
    let bestDist = 420;

    for (const r of this.scene.reactives) {
      if (!r.active) continue;
      const d = Phaser.Math.Distance.Between(px, py, r.x, r.y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: r.x, y: r.y };
      }
    }
    return best;
  }
}
