/**
 * Pure domain tuning specification (§9 Game Feel Spec).
 * Zero Phaser imports — safe for Node unit tests and the reachability validator.
 */
export const DEFAULT_TUNING = {
  /** Downward acceleration, px/s². Arcade physics world gravity. */
  gravity: 1900,
  /** Terminal fall speed, px/s. */
  maxFall: 880,

  /** Horizontal acceleration while a direction is held, px/s². */
  runAccel: 2500,
  /** Deceleration when no direction is held on the ground, px/s². */
  runDecel: 3200,
  /** Acceleration while airborne, px/s². */
  airAccel: 1850,
  /** Top running speed, px/s. */
  maxRun: 265,

  /** Instant upward speed applied on jump, px/s. Height ≈ v² / (2·gravity). */
  jumpVelocity: 660,
  /** Multiply upward velocity by this when jump is released early (§9: ×0.45). */
  jumpCut: 0.45,
  /** Reduced gravity multiplier near jump apex when |vy| < apexThreshold (§9: ×0.6). */
  apexGravityMult: 0.6,
  /** Vertical speed window around jump peak for apex hang (§9: 40 px/s). */
  apexThreshold: 40,
  /** Upward pixel nudge past ledge corners during rising jump (§9: 6 px). */
  cornerCorrectionPx: 6,
  /** Grace period after leaving a ledge where a jump still works (§9: 100 ms). */
  coyoteMs: 100,
  /** How early a jump press is remembered before landing (§9: 120 ms). */
  jumpBufferMs: 120,

  /** Dash burst speed, px/s. */
  dashSpeed: 540,
  /** Dash burst duration, ms. */
  dashDurationMs: 150,

  /** Upward speed after stomping an enemy, px/s. */
  stompBounce: 430,
  /** Upward speed from a spring, px/s. */
  springVelocity: 1000,

  /** Hit-stop freeze on player damage, ms (§9: 60 ms). */
  hitStopMs: 60,
  /** Hit-stop freeze on boss damage, ms (§9: 90 ms). */
  bossHitStopMs: 90,
  /** Invulnerability window after taking a hit, ms (§9: 1200 ms). */
  invulnMs: 1200,
  /** Invulnerability window on checkpoint respawn, ms (§10.3: 1000 ms). */
  respawnInvulnMs: 1000,
  /** Horizontal knockback away from the thing that hit you, px/s. */
  knockbackX: 210,
  /** Vertical knockback when hit, px/s. */
  knockbackY: 300,

  /** Camera follow lerp (§9: 0.12). */
  cameraLerp: 0.12,
  /** Camera directional look-ahead offset, px. */
  cameraLookAheadPx: 46,
};

export type TuningMap = typeof DEFAULT_TUNING;
