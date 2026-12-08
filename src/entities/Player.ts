import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { CHARACTERS, type AbilitySlotKey, type CharacterConfig } from '@/models/characters';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId } from '@/types';
import { approach } from '@/utils/math';
import { audio } from '@/views/audio/AudioView';
import type { PlayerSpec } from '@/content/player';
import type { GameScene } from '@/scenes/GameScene';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

export type PlayerFsmState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'dash'
  | 'ability'
  | 'hurt'
  | 'dead'
  | 'respawn'
  | 'cutscene';

/**
 * 11-State Guardian Controller (`src/entities/Player.ts` — §7 & §9):
 *
 * Implements:
 *  - Explicit FSM: Idle, Run, Jump, Fall, Land, Dash, Ability, Hurt, Dead, Respawn, Cutscene
 *  - Distinct per-Guardian physics & abilities (Arin, Aqua, Frost, Ember)
 *  - Full §9 Game Feel: 100 ms coyote, 120 ms jump buffer, ×0.45 variable jump cut,
 *    ×0.6 apex hang, 6 px corner correction, 80 ms squash/stretch, dust bursts, footstep SFX
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  fsmState: PlayerFsmState = 'idle';
  dead = false;
  characterId: CharacterId = 'arin';
  characterConfig: CharacterConfig = CHARACTERS.arin;

  /** Environmental modifiers set each frame by GameScene overlaps. */
  inWater = false;
  onIceFloor = false;
  externalPushX = 0;
  externalPushY = 0;

  /** Active defensive/utility buffs. */
  bubbleShieldActive = false;
  heatAuraUntil = 0;

  private shieldVisual?: Phaser.GameObjects.Arc;
  private auraVisual?: Phaser.GameObjects.Arc;

  private coyote = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private wasOnGround = false;
  private invulnUntil = 0;
  private facing = 1;

  private dashCharges = 1;
  private dashUntil = 0;
  private dashVelX = 0;
  private dashVelY = 0;
  private abilityAnimUntil = 0;
  private stepTimerMs = 0;

  private cooldownUntil: Record<AbilitySlotKey, number> = {
    primary: 0,
    secondary: 0,
    dash: 0,
  };

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    spec: PlayerSpec,
    initialCharacter: CharacterId = 'arin',
  ) {
    super(scene, x, y, CHARACTERS[initialCharacter].textureKey, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);

    this.shieldVisual = scene.add
      .circle(x, y, 20, 0x7fd8ff, 0.24)
      .setStrokeStyle(2, 0x3fa9ff, 0.9)
      .setDepth(DEPTH.player + 1)
      .setVisible(false);

    this.auraVisual = scene.add
      .circle(x, y, 22, 0xff7a2f, 0.2)
      .setStrokeStyle(2, 0xffb347, 0.9)
      .setDepth(DEPTH.player + 1)
      .setVisible(false);

    this.setCharacter(initialCharacter);

    scene.events.once('shutdown', () => {
      this.shieldVisual?.destroy();
      this.auraVisual?.destroy();
    });
  }

  get direction(): number {
    return this.facing;
  }

  get isDashing(): boolean {
    return this.fsmState === 'dash';
  }

  hasHeatAura(time: number): boolean {
    return time < this.heatAuraUntil;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil || this.fsmState === 'dash';
  }

  setCutscene(locked: boolean): void {
    if (locked) {
      this.fsmState = 'cutscene';
      this.body.setVelocity(0, 0);
    } else if (this.fsmState === 'cutscene') {
      this.fsmState = 'idle';
    }
  }

  setCharacter(id: CharacterId): void {
    this.characterId = id;
    this.characterConfig = CHARACTERS[id] ?? CHARACTERS.arin;
    this.setTexture(this.characterConfig.textureKey, 0);
    this.playAnim('idle');
    gameState.setCharacter(id);
  }

  /** Refill air dash (called on ground landing and when Arin dashes through a Crystal Node). */
  refillDash(): void {
    this.dashCharges = 1;
    this.cooldownUntil.dash = 0;
  }

  consumeBubbleShield(): boolean {
    if (!this.bubbleShieldActive) return false;
    this.bubbleShieldActive = false;
    this.shieldVisual?.setVisible(false);
    audio.playSfx('ability-bubble-shield');
    this.emitDust(this.x, this.y, 0x7fd8ff, 8);
    return true;
  }

  /** Safe checkpoint respawn (§10.3): resets cooldowns, buffs, velocity, and grants 1.0 s i-frames. */
  respawnAt(x: number, y: number, time: number): void {
    // Stop the death float-away tween (it can still be mid-flight if the scene was paused
    // for the death prompt) — otherwise it drags the respawned hero back into the pit.
    this.scene.tweens.killTweensOf(this);
    this.dead = false;
    this.fsmState = 'respawn';
    this.setAlpha(1);
    this.clearTint();
    this.setScale(1, 1);
    this.body.enable = true;
    this.body.checkCollision.none = false;
    this.body.reset(x, y);
    this.body.setAllowGravity(true);

    this.coyote = 0;
    this.buffer = 0;
    this.dashCharges = 1;
    this.dashUntil = 0;
    this.bubbleShieldActive = false;
    this.heatAuraUntil = 0;
    this.shieldVisual?.setVisible(false);
    this.auraVisual?.setVisible(false);
    this.cooldownUntil = { primary: 0, secondary: 0, dash: 0 };
    this.invulnUntil = time + TUNING.respawnInvulnMs;
    input.clearTransient();

    audio.playSfx('respawn');
    this.emitDust(x, y, this.characterConfig.accent, 10);
  }

  override update(time: number, delta: number): void {
    if (this.dead || this.fsmState === 'dead') return;
    if (this.fsmState === 'cutscene') {
      this.syncAuraVisuals(time);
      return;
    }

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;
    const mov = this.characterConfig.movement;

    // Landing squash + dust + dash refill (§9)
    if (onGround && !this.wasOnGround) {
      this.dashCharges = 1;
      if (this.fsmState !== 'dash') {
        this.fsmState = 'land';
        this.squashStretch(1.16, 0.84);
        audio.playSfx('land');
        this.emitDust(this.x, this.body.bottom, 0xdbe7ff, 4);
      }
    }
    if (onGround) this.dashCharges = 1;

    // --- Active Dash State ------------------------------------------------
    if (time < this.dashUntil) {
      this.fsmState = 'dash';
      this.body.setAllowGravity(false);
      this.body.setVelocity(this.dashVelX, this.dashVelY);
      if (Math.random() < 0.65) {
        this.emitDust(this.x, this.y, this.characterConfig.accent, 1);
      }
      this.syncAuraVisuals(time);
      this.wasOnGround = onGround;
      return;
    } else if (!this.body.allowGravity) {
      this.body.setAllowGravity(true);
    }

    // --- Gravity scaling, apex hang (§9), water swim, & frost wall-cling ---
    const vy = this.body.velocity.y;
    const nearApex = !onGround && !this.inWater && Math.abs(vy) < TUNING.apexThreshold;
    let gravMult = mov.gravityScale * (nearApex ? TUNING.apexGravityMult : 1);
    if (this.inWater) {
      gravMult = this.characterId === 'aqua' ? 0.24 : 0.45;
    }
    this.body.setGravityY(TUNING.gravity * (gravMult - 1));

    const maxFall = this.inWater ? 240 : Math.min(TUNING.maxFall, mov.maxFall);
    this.body.setMaxVelocity(mov.runSpeed * 2.4, maxFall);

    // Frost ice-wall cling (§7)
    const touchingWall = (this.body.blocked.left && input.left) || (this.body.blocked.right && input.right);
    const wallClinging =
      !onGround && !this.inWater && mov.wallBehavior === 'ice-cling' && touchingWall && vy > 0;
    if (wallClinging && this.body.velocity.y > 95) {
      this.body.setVelocityY(95);
    }

    // --- Coyote time + Jump buffer ----------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- Horizontal Movement ----------------------------------------------
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const speedCap = this.inWater && this.characterId !== 'aqua' ? mov.runSpeed * 0.72 : mov.runSpeed;
    const targetVx = dir * speedCap + this.externalPushX;

    // Player-adjustable control sensitivity (Settings → Control Sensitivity)
    const sens = save.settings.controlSensitivity ?? 1;
    let accel = (onGround ? (dir !== 0 ? mov.accel : mov.decel) : mov.airAccel) * sens;
    if (onGround && this.onIceFloor && dir === 0) {
      // Slippery ice floor momentum; Frost handles ice with controlled skate glide
      accel = this.characterId === 'frost' ? 900 : 480;
    }
    this.body.setVelocityX(approach(this.body.velocity.x, targetVx, accel * dt));

    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    // Footstep cadence & dust
    if (onGround && Math.abs(this.body.velocity.x) > 90 && dir !== 0) {
      this.stepTimerMs += delta;
      if (this.stepTimerMs >= 240) {
        this.stepTimerMs = 0;
        audio.playSfx('step');
        this.emitDust(this.x, this.body.bottom, 0xc9d6e8, 1);
      }
    } else {
      this.stepTimerMs = 180;
    }

    // --- Aqua Underwater Swim & Buoyant Bubble Lift -----------------------
    if (this.inWater && this.characterId === 'aqua') {
      if (input.jumpHeld || input.up) {
        this.body.setVelocityY(approach(this.body.velocity.y, -230, 1400 * dt));
      } else if (input.down) {
        this.body.setVelocityY(approach(this.body.velocity.y, 210, 1400 * dt));
      } else if (this.bubbleShieldActive) {
        this.body.setVelocityY(approach(this.body.velocity.y, -110, 600 * dt));
      }
    }

    // --- Jump & Wall-Jump -------------------------------------------------
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.executeJump(mov.jumpVel);
      } else if (wallClinging) {
        const pushDir = this.body.blocked.left ? 1 : -1;
        this.facing = pushDir;
        this.setFlipX(pushDir < 0);
        this.body.setVelocity(pushDir * mov.runSpeed * 0.95, -mov.jumpVel * 0.92);
        this.buffer = 0;
        this.jumpCutDone = false;
        audio.playSfx('jump');
        this.squashStretch(0.84, 1.16);
      } else if (this.inWater && this.characterId === 'aqua') {
        this.executeJump(mov.jumpVel * 0.65);
      } else if (this.tryAirJump()) {
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    // Variable jump height cut (§9: ×0.45)
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0 && !this.inWater) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // Upward ledge corner correction (§9: nudge up to 6 px past corner)
    this.applyCornerCorrection();

    // --- Abilities (Primary E, Secondary Q, Dash Shift) -------------------
    if (input.consumePrimary()) this.tryTriggerAbility('primary', time);
    if (input.consumeSecondary()) this.tryTriggerAbility('secondary', time);
    if (input.consumeDash()) this.tryTriggerAbility('dash', time);

    // Reset transient external push after applying
    if (this.externalPushY !== 0) {
      this.body.velocity.y += this.externalPushY * dt;
    }
    this.externalPushX = 0;
    this.externalPushY = 0;

    // --- FSM State & Animation Resolution ---------------------------------
    const vx = Math.abs(this.body.velocity.x);
    if (time < this.abilityAnimUntil) {
      this.fsmState = 'ability';
      this.playAnim('jump');
    } else if (!onGround) {
      this.fsmState = this.body.velocity.y < 0 ? 'jump' : 'fall';
      this.playAnim(this.body.velocity.y < 0 ? 'jump' : 'fall');
    } else if (vx > 18) {
      this.fsmState = 'run';
      this.playAnim('run');
    } else {
      this.fsmState = 'idle';
      this.playAnim('idle');
    }

    // Invulnerability flicker (§9: 1.2 s)
    const invuln = time < this.invulnUntil;
    this.setAlpha(invuln ? 0.45 + 0.3 * Math.sin(time / 48) : 1);

    this.syncAuraVisuals(time);
    this.wasOnGround = onGround;
  }

  private executeJump(jumpVel: number): void {
    this.body.setVelocityY(-jumpVel);
    this.buffer = 0;
    this.coyote = 0;
    this.jumpCutDone = false;
    this.fsmState = 'jump';
    audio.playSfx('jump');
    this.squashStretch(0.84, 1.18);
    this.emitDust(this.x, this.body.bottom, 0xdbe7ff, 5);
  }

  private applyCornerCorrection(): void {
    const gameScene = this.scene as GameScene;
    if (!gameScene.level || this.body.velocity.y >= -40) return;
    const nudge = TUNING.cornerCorrectionPx;
    if (nudge <= 0) return;

    // If head clips the very outer 6 px edge of an overhead tile while center is clear, nudge horizontally
    const topY = this.body.top - 2;
    const leftBlocked = gameScene.level.isSolidAt(this.body.left + 1, topY);
    const rightBlocked = gameScene.level.isSolidAt(this.body.right - 1, topY);
    const centerClear = !gameScene.level.isSolidAt(this.x, topY);

    if (centerClear && leftBlocked && !rightBlocked) {
      const innerClear = !gameScene.level.isSolidAt(this.body.left + nudge, topY);
      if (innerClear) this.x += 2;
    } else if (centerClear && rightBlocked && !leftBlocked) {
      const innerClear = !gameScene.level.isSolidAt(this.body.right - nudge, topY);
      if (innerClear) this.x -= 2;
    }
  }

  private tryTriggerAbility(slot: AbilitySlotKey, time: number): void {
    const ability = this.characterConfig.abilities.find((a) => a.slot === slot);
    if (!ability) return;

    // Arin's Crystal Dash unlocks mid-L2 at the Crystal Shrine (or via Judge Mode U)
    if (this.characterId === 'arin' && slot === 'dash' && !save.crystalDashUnlocked) {
      return;
    }

    if (time < this.cooldownUntil[slot]) return;
    if (slot === 'dash' && this.dashCharges <= 0) return;

    const gameScene = this.scene as GameScene;

    if (slot === 'dash') {
      this.dashCharges -= 1;
      this.cooldownUntil.dash = time + ability.cooldownMs;
      this.startDash(time, ability.id === 'crystal-dash');
      audio.playSfx(ability.sfx);
      bus.emit('ability:used', {
        characterId: this.characterId,
        slot: 'dash',
        cooldownMs: ability.cooldownMs,
      });
      if (typeof gameScene.onPlayerDash === 'function') {
        gameScene.onPlayerDash(this.characterConfig.element);
      }
      return;
    }

    this.cooldownUntil[slot] = time + ability.cooldownMs;
    this.abilityAnimUntil = time + 160;
    audio.playSfx(ability.sfx);
    bus.emit('ability:used', {
      characterId: this.characterId,
      slot,
      cooldownMs: ability.cooldownMs,
    });

    if (ability.id === 'bubble-shield') {
      this.bubbleShieldActive = true;
      this.shieldVisual?.setVisible(true);
      return;
    }

    if (ability.id === 'heat-aura') {
      this.heatAuraUntil = time + 3500;
      this.auraVisual?.setVisible(true);
      return;
    }

    if (typeof gameScene.executeGuardianAbility === 'function') {
      gameScene.executeGuardianAbility(ability.id, ability.element, this.facing);
    }
  }

  private startDash(time: number, allowEightWay: boolean): void {
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = allowEightWay ? (input.down ? 1 : 0) - (input.up ? 1 : 0) : 0;

    if (dx === 0 && dy === 0) dx = this.facing;
    const len = Math.hypot(dx, dy) || 1;
    const speed =
      this.characterId === 'ember' ? TUNING.dashSpeed * 1.08 : TUNING.dashSpeed;

    this.dashVelX = (dx / len) * speed;
    this.dashVelY = (dy / len) * speed;
    this.dashUntil = time + TUNING.dashDurationMs;
    this.fsmState = 'dash';
    this.squashStretch(1.22, 0.82);
  }

  private playAnim(action: 'idle' | 'run' | 'jump' | 'fall' | 'hurt'): void {
    const charKey = `${this.characterId}-${action}`;
    if (this.scene.anims.exists(charKey)) {
      this.play(charKey, true);
    } else {
      this.play(PLAYER_ANIM[action], true);
    }
  }

  private squashStretch(sx: number, sy: number): void {
    if (save.settings.reducedMotion) return;
    this.setScale(sx, sy);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1,
      scaleY: 1,
      duration: 80,
      ease: 'Sine.easeOut',
    });
  }

  private syncAuraVisuals(time: number): void {
    if (this.shieldVisual) {
      this.shieldVisual.setPosition(this.x, this.y).setVisible(this.bubbleShieldActive);
    }
    if (this.auraVisual) {
      const active = time < this.heatAuraUntil;
      this.auraVisual.setPosition(this.x, this.y).setVisible(active);
    }
  }

  private emitDust(x: number, y: number, tint: number, count: number): void {
    if (save.settings.reducedMotion) return;
    const emitter = this.scene.add.particles(x, y, TEX.particle, {
      speed: { min: 24, max: 85 },
      angle: { min: 195, max: 345 },
      lifespan: 260,
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.75, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(count);
    this.scene.time.delayedCall(300, () => emitter.destroy());
  }

  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
    this.dashCharges = 1;
  }

  protected tryAirJump(): boolean {
    return false;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
    this.dashCharges = 1;
    audio.playSfx('jump');
    this.squashStretch(0.8, 1.24);
  }

  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.fsmState = 'hurt';
    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.playAnim('hurt');
    audio.playSfx(this.characterConfig.hurtSfx);

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(160, () => {
      if (this.active) this.clearTint();
    });
    return true;
  }

  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.fsmState = 'dead';
    this.bubbleShieldActive = false;
    this.heatAuraUntil = 0;
    this.shieldVisual?.setVisible(false);
    this.auraVisual?.setVisible(false);
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -250);
    this.body.setAllowGravity(true);
    this.playAnim('hurt');
    audio.playSfx('death');
    this.setTint(0xff5a6e);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 44,
      duration: 480,
      delay: 90,
    });
  }
}
