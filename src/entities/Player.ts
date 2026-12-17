import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { bus } from '@/core/EventBus';
import type { ClipName } from '@/art/rig';
import { HERO_FRAME } from '@/art/rig';
import { heroLook, heroTexture, type HeroLook } from '@/core/heroLook';
import { TEX } from '@/core/textures';
import { HERO_ORIGIN_Y, PLAYER_SPEC } from '@/content/player';
import { CHARACTERS, type AbilitySlotKey, type CharacterConfig } from '@/models/characters';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId } from '@/types';
import { approach } from '@/utils/math';
import { audio } from '@/views/audio/AudioView';
import type { GameScene } from '@/scenes/GameScene';

export type PlayerFsmState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'land'
  | 'dash'
  | 'ability'
  | 'strike'
  | 'wall'
  | 'hurt'
  | 'dead'
  | 'respawn'
  | 'cutscene';

/**
 * Guardian Controller (`src/entities/Player.ts` — §7 & §9):
 *
 * Implements:
 *  - Explicit FSM: Idle, Run, Jump, Fall, Land,  Dash, Strike, Wall, Ability, Hurt, Dead,
 *    Respawn, Cutscene
 *  - Distinct per-Guardian physics & abilities (Arin, Aqua, Frost, Ember)
 *  - Full §9 Game Feel: 100 ms coyote, 120 ms jump buffer, ×0.45 variable jump cut,
 *    ×0.6 apex hang, 6 px corner correction, dust bursts, dash afterimages, footstep SFX
 *  - A two-hit melee chain (`F`) that cuts enemies, deflects orbs and wounds an exposed Umbra
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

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

  /** True while the Core lends Arin its full power (Umbra finale). */
  private awakened = false;
  private look: HeroLook = 'arin';
  private shieldVisual?: Phaser.GameObjects.Image;
  private auraVisual?: Phaser.GameObjects.Image;
  private halo?: Phaser.GameObjects.Image;
  private shadow?: Phaser.GameObjects.Ellipse;

  private strikeStep: 0 | 1 | 2 = 0;
  private strikeStartedAt = 0;
  private strikeUntil = 0;
  private strikeLanded = true;
  private strikeBuffer = 0;
  private landUntil = 0;
  private hurtUntil = 0;
  private nextGhostAt = 0;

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
    initialCharacter: CharacterId = 'arin',
  ) {
    super(scene, x, y, heroTexture(heroLook(initialCharacter)), 0);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player).setOrigin(0.5, HERO_ORIGIN_Y);
    const { width, height } = PLAYER_SPEC.body;
    this.body.setSize(width, height, false);
    this.body.setOffset((HERO_FRAME.w - width) / 2, HERO_FRAME.feetY - height);
    this.body.setCollideWorldBounds(false);

    const add = Phaser.BlendModes.ADD;
    this.shadow = scene.add.ellipse(x, y, 34, 8, 0x02010a, 0.4).setDepth(DEPTH.decorBack);
    this.halo = scene.add
      .image(x, y - 14, TEX.glow)
      .setScale(1.15)
      .setAlpha(0.26)
      .setBlendMode(add)
      .setDepth(DEPTH.player - 1);
    this.shieldVisual = scene.add
      .image(x, y, TEX.fxRing)
      .setTint(0x7fd8ff)
      .setScale(0.86)
      .setBlendMode(add)
      .setDepth(DEPTH.player + 1)
      .setVisible(false);
    this.auraVisual = scene.add
      .image(x, y, TEX.glow)
      .setTint(0xff7a2f)
      .setScale(1.1)
      .setBlendMode(add)
      .setDepth(DEPTH.player + 1)
      .setVisible(false);

    this.setCharacter(initialCharacter);

    scene.events.once('shutdown', () => {
      this.shieldVisual?.destroy();
      this.auraVisual?.destroy();
      this.halo?.destroy();
      this.shadow?.destroy();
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
    this.refreshLook();
    gameState.setCharacter(id);
  }

  /** Re-read story progress (Crystal Dash, awakening) and change Arin's body to match. */
  refreshLook(): void {
    this.look = heroLook(this.characterId, this.awakened);
    this.setTexture(heroTexture(this.look), 0);
    this.halo?.setTint(this.characterConfig.accent);
    this.playClip('idle');
  }

  /** The Core's final gift: Arin becomes the Crystal Guardian. */
  awaken(): void {
    this.awakened = true;
    this.setCharacter('arin');
  }

  get isStriking(): boolean {
    return this.fsmState === 'strike';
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
    this.strikeUntil = 0;
    this.strikeStep = 0;
    this.hurtUntil = 0;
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
    (this.scene as GameScene).fxRing(x, y - 10, this.characterConfig.accent, 0.2, 1.6);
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
        this.landUntil = time + 130;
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
      this.playClip('dash');
      if (time >= this.nextGhostAt) {
        this.nextGhostAt = time + 26;
        this.spawnGhost();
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
    // Committing to a grounded swing plants the feet a little
    const swing = onGround && time < this.strikeUntil ? 0.45 : 1;
    const targetVx = dir * speedCap * swing + this.externalPushX;

    // Player-adjustable control sensitivity (Settings → Control Sensitivity)
    const sens = save.settings.controlSensitivity ?? 1;
    let accel = (onGround ? (dir !== 0 ? mov.accel : mov.decel) : mov.airAccel) * sens;
    if (onGround && this.onIceFloor && dir === 0) {
      // Slippery ice floor momentum; Frost handles ice with controlled skate glide
      accel = this.characterId === 'frost' ? 900 : 480;
    }
    this.body.setVelocityX(approach(this.body.velocity.x, targetVx, accel * dt));

    if (dir !== 0 && time >= this.strikeUntil) {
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
        this.emitDust(this.x - pushDir * 8, this.y, 0xdff4ff, 6);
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
    // Arin has no elemental primary, so the ability key swings the blade too.
    const hasPrimary = this.characterConfig.abilities.some((a) => a.slot === 'primary');
    if (input.consumeStrike()) this.strikeBuffer = 150;
    if (input.consumePrimary()) {
      if (hasPrimary) this.tryTriggerAbility('primary', time);
      else this.strikeBuffer = 150;
    }
    this.updateStrike(time, delta);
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
    this.anims.timeScale = 1;
    if (time < this.hurtUntil) {
      this.fsmState = 'hurt';
      this.playClip('hurt');
    } else if (time < this.strikeUntil) {
      this.fsmState = 'strike';
    } else if (time < this.abilityAnimUntil) {
      this.fsmState = 'ability';
      this.playClip('cast');
    } else if (wallClinging) {
      this.fsmState = 'wall';
      this.playClip('wall');
    } else if (!onGround) {
      const rising = this.body.velocity.y < 0;
      this.fsmState = rising ? 'jump' : 'fall';
      this.playClip(rising ? 'jump' : 'fall');
    } else if (vx > 18) {
      this.fsmState = 'run';
      this.playClip('run');
      this.anims.timeScale = Phaser.Math.Clamp(vx / 215, 0.55, 1.25);
    } else if (time < this.landUntil) {
      this.fsmState = 'land';
      this.playClip('land');
    } else {
      this.fsmState = 'idle';
      this.playClip('idle');
    }

    // Invulnerability flicker (§9: 1.2 s)
    const invuln = time < this.invulnUntil;
    this.setAlpha(invuln ? 0.45 + 0.3 * Math.sin(time / 48) : 1);

    this.syncAuraVisuals(time);
    this.wasOnGround = onGround;
  }

  /** Two-hit chain: press again during (or just after) the first cut for the rising slash. */
  private updateStrike(time: number, delta: number): void {
    const HIT_AT = 70;
    const SWING_MS = 190;
    const CHAIN_MS = 260;
    this.strikeBuffer = Math.max(0, this.strikeBuffer - delta);
    const gs = this.scene as GameScene;

    if (!this.strikeLanded && time >= this.strikeStartedAt + HIT_AT) {
      this.strikeLanded = true;
      gs.resolveStrike(this.strikeStep === 2 ? 2 : 1, this.facing);
    }

    if (this.strikeBuffer <= 0 || time < this.strikeUntil || time < this.hurtUntil) return;
    const chained = this.strikeStep === 1 && time < this.strikeUntil + CHAIN_MS;
    if (this.strikeStep === 2 && time < this.strikeUntil + 110) return;

    this.strikeStep = chained ? 2 : 1;
    this.strikeBuffer = 0;
    this.strikeStartedAt = time;
    this.strikeUntil = time + SWING_MS;
    this.strikeLanded = false;
    this.play(`${this.look}-strike${this.strikeStep}`, false);
    audio.playSfx('slash');
    gs.fxSlash(this.x, this.y - 12, this.facing, this.strikeStep, this.characterConfig.accent);
    // A short lunge keeps the swing connected to the ground game
    if (this.body.blocked.down) this.body.velocity.x += this.facing * 120;
    else if (this.body.velocity.y > 0) this.body.velocity.y *= 0.35;
  }

  /** Fading silhouette left behind by a dash. */
  private spawnGhost(): void {
    if (save.settings.reducedMotion) return;
    const ghost = this.scene.add
      .image(this.x, this.y, this.texture.key, this.frame.name)
      .setOrigin(0.5, HERO_ORIGIN_Y)
      .setFlipX(this.flipX)
      .setTintFill(this.characterConfig.accent)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.player - 1);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 260,
      onComplete: () => ghost.destroy(),
    });
  }

  private executeJump(jumpVel: number): void {
    this.body.setVelocityY(-jumpVel);
    this.buffer = 0;
    this.coyote = 0;
    this.jumpCutDone = false;
    this.fsmState = 'jump';
    audio.playSfx('jump');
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
    this.strikeUntil = 0;
    this.nextGhostAt = 0;
    (this.scene as GameScene).fxDash(this.x, this.y - 10, dx / len, dy / len, this.characterConfig.accent);
  }

  private playClip(clip: ClipName): void {
    this.play(`${this.look}-${clip}`, true);
  }

  private syncAuraVisuals(time: number): void {
    const cy = this.y - 12;
    const pulse = Math.sin(time * 0.008);
    this.shieldVisual
      ?.setPosition(this.x, cy)
      .setVisible(this.bubbleShieldActive)
      .setScale(0.86 + pulse * 0.03);
    this.auraVisual
      ?.setPosition(this.x, cy)
      .setVisible(time < this.heatAuraUntil)
      .setScale(1.1 + pulse * 0.1)
      .setAlpha(time > this.heatAuraUntil - 800 ? 0.45 + pulse * 0.3 : 0.85);
    this.halo?.setPosition(this.x, cy).setAlpha(this.awakened ? 0.6 + pulse * 0.1 : 0.24 + pulse * 0.03);

    // Contact shadow: find the floor up to five tiles below
    const level = (this.scene as GameScene).level;
    if (!this.shadow || !level) return;
    const feet = this.body.bottom;
    let drop = this.body.blocked.down ? 0 : 999;
    for (let d = 0; drop === 999 && d < 160; d += 8) {
      if (level.isSolidAt(this.x, feet + d)) drop = Math.floor((feet + d) / 32) * 32 - feet;
    }
    this.shadow
      .setVisible(drop < 160)
      .setPosition(this.x, feet + drop + 1)
      .setScale(1 - drop / 260)
      .setAlpha(0.42 * (1 - drop / 170));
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
    audio.playSfx('spring');
  }

  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.fsmState = 'hurt';
    this.hurtUntil = time + 220;
    this.strikeUntil = 0;
    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.playClip('hurt');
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
    this.playClip('hurt');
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
