import Phaser from 'phaser';
import { UMBRA_FRAME } from '@/art/manifest';
import { DEPTH } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Walker } from '@/entities/enemies/Walker';
import { Wraith } from '@/entities/enemies/Wraith';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import { BOSS_INTRO_LINES } from '@/models/dialogue';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId, ElementType } from '@/types';
import { audio } from '@/views/audio/AudioView';
import type { GameScene } from '@/scenes/GameScene';

type Attack = 'fan' | 'wave' | 'slam' | 'rain';

const PHASES: Record<1 | 2 | 3, { attacks: Attack[]; rest: number; openMs: number; windupMs: number }> = {
  1: { attacks: ['fan', 'wave'], rest: 700, openMs: 2500, windupMs: 620 },
  2: { attacks: ['slam', 'fan', 'wave'], rest: 520, openMs: 2200, windupMs: 540 },
  3: { attacks: ['rain', 'slam', 'fan', 'wave'], rest: 380, openMs: 2000, windupMs: 480 },
};
const GROUND_Y = 84; // boss position → arena floor
const CRIMSON = 0xff3f62;

/**
 * 3-Phase Final Boss: Umbra, the Dark King (`boss.umbra` — §12.2 L5).
 *
 * Every attack is telegraphed (>= 480 ms) and followed by an opening where the core in his chest
 * burns blue. That is when blades, stomps and dashes wound him; a deflected orb opens him early.
 *
 *  - Phase 1 (HP 12 → 8): shadow-blade fan and ground shockwaves
 *  - Phase 2 (HP 8 → 4): adds a tracked leap-slam and summons his court
 *  - Phase 3 (HP 4 → 0): adds blade rain; `1` / `2` / `3` call Aqua, Frost and Ember.
 *    At 1 HP the Core awakens Arin as the Crystal Guardian for the finishing strike.
 */
export class UmbraBoss extends Phaser.Physics.Arcade.Sprite implements ElementReactive {
  declare body: Phaser.Physics.Arcade.Body;
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['fire', 'crystal', 'ice', 'water'];

  readonly maxHp = 18;
  hp = 18;
  /** Cuts landed in the current opening; the third makes him throw the hero off. */
  private cutsThisOpening = 0;
  phase: 1 | 2 | 3 = 1;
  defeated = false;

  private readonly arenaCenterX: number;
  private readonly homeY: number;
  private vulnerableUntil = 0;
  private stunUntil = 0;
  private nextAttackAt = 0;
  private busyUntil = 0;
  private attackIndex = 0;
  private airborne = false;
  private hitCooldownUntil = 0;
  private assistCooldownUntil: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  private arinAwakened = false;
  private engaged = false;
  private guardTipShown = false;
  private readonly aura: Phaser.GameObjects.Image;

  constructor(scene: GameScene, x: number, y: number, startPhase3 = false) {
    super(scene, x, y + 48 - GROUND_Y, TEX.umbra, 0);
    this.arenaCenterX = x;
    this.homeY = this.y;

    if (startPhase3) {
      this.hp = 6;
      this.phase = 3;
    }

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.registerReactive(this);
    scene.boss = this;

    const { w, h, ox, oy } = UMBRA_FRAME;
    this.setDepth(DEPTH.enemies + 2).setOrigin(ox / w, oy / h);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(54, 118, false);
    this.body.setOffset(ox - 27, oy - 48);
    this.play('umbra-idle');

    this.aura = scene.add
      .image(x, this.y, TEX.glow)
      .setTint(0x7a2bd0)
      .setScale(3)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.enemies + 1);
    this.once('destroy', () => {
      this.aura.destroy();
      if (scene.boss === this) scene.boss = undefined;
    });

    scene.events.once('shutdown', () => {
      bus.emit('boss:health', {
        hp: 0,
        maxHp: this.maxHp,
        phase: 1,
        name: 'Umbra, the Dark King',
        visible: false,
      });
    });
  }

  get isVulnerable(): boolean {
    const now = this.scene.time.now;
    return now < this.vulnerableUntil || now < this.stunUntil || this.hp === 1;
  }

  /** True once the hero has entered the throne arena. */
  get inCombat(): boolean {
    return this.engaged && !this.defeated;
  }

  /** Abilities test against the whole body, not just its centre. */
  reactBounds(): Phaser.Geom.Rectangle {
    const b = this.body;
    return new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height);
  }

  onElement(element: ElementType): boolean {
    if (this.defeated) return true;
    if (element === 'ice') {
      this.bind(2400);
      return true;
    }
    if (this.isVulnerable || element === 'fire' || element === 'crystal') {
      this.takeBossHit(1);
      return true;
    }
    return false;
  }

  /** A blade cut. Returns false when his guard turns it aside. */
  onStrike(damage: number): boolean {
    if (this.defeated) return false;
    if (this.isVulnerable) {
      const landed = this.takeBossHit(damage);
      if (landed && !this.defeated && this.hp > 1 && ++this.cutsThisOpening >= 3) this.throwOff();
      return landed;
    }
    audio.playSfx('clang');
    if (!this.guardTipShown) {
      this.guardTipShown = true;
      bus.emit('toast', { text: 'His guard holds! Strike when the core burns BLUE.', accent: 0x5ee7ff });
    }
    return false;
  }

  /** Closes the opening early, so every phase has to be read more than once. */
  private throwOff(): void {
    const gs = this.scene as GameScene;
    const now = this.scene.time.now;
    this.cutsThisOpening = 0;
    this.vulnerableUntil = now;
    this.stunUntil = Math.min(this.stunUntil, now);
    this.nextAttackAt = now + 620;
    const dir = gs.player.x < this.x ? -1 : 1;
    gs.player.body.setVelocity(dir * 300, -240);
    gs.fxRing(this.x, this.y - 10, CRIMSON, 0.3, 2.6, 360);
    gs.shakeCamera(160, 0.006);
    audio.playSfx('boss-roar');
  }

  /** One of his own orbs, returned to sender. */
  onDeflected(): void {
    if (this.defeated) return;
    this.vulnerableUntil = Math.max(this.vulnerableUntil, this.scene.time.now + 1900);
    this.takeBossHit(1);
  }

  takeBossHit(damage = 1): boolean {
    const now = this.scene.time.now;
    if (this.defeated || now < this.hitCooldownUntil) return false;
    this.hitCooldownUntil = now + 330;

    const gs = this.scene as GameScene;
    this.hp = Math.max(0, this.hp - damage);
    audio.playSfx('boss-hit');
    gs.triggerHitStop(true);
    gs.shakeCamera(130, 0.006);
    gs.spawnBurst(this.x, this.y - 18, 0x5ee7ff, 18, TEX.fxShard);
    gs.fxRing(this.x, this.y - 18, 0x8ff4ff, 0.2, 1.5);
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => {
      if (this.active) this.clearTint();
    });

    if (this.hp <= 12 && this.phase === 1) {
      this.phase = 2;
      audio.playMusic('boss2');
      this.enragePulse();
      bus.emit('toast', { text: 'PHASE 2 · The king calls his court!', accent: 0xff7a2f });
      this.summonCourt();
    }

    if (this.hp <= 6 && this.phase < 3) {
      this.phase = 3;
      gs.bossPhase3CheckpointReached = true;
      audio.playMusic('boss3');
      audio.playSfx('unlock-fanfare');
      this.enragePulse();
      bus.emit('toast', {
        text: 'GUARDIAN CALL!  [1] Aqua   [2] Frost   [3] Ember',
        accent: 0x5ee7ff,
      });
    }

    if (this.hp === 1 && !this.arinAwakened) {
      this.arinAwakened = true;
      save.unlockCrystalDash();
      gs.player.awaken();
      gs.player.refillDash();
      gs.fxRing(gs.player.x, gs.player.y - 12, 0xffffff, 0.2, 3.4, 620);
      gs.fxRing(gs.player.x, gs.player.y - 12, 0x5ee7ff, 0.1, 2.4, 900);
      gs.spawnBurst(gs.player.x, gs.player.y - 12, 0x8ff4ff, 22, TEX.fxShard);
      audio.playSfx('unlock-fanfare');
      bus.emit('toast', {
        text: 'The Core awakens ARIN, the Crystal Guardian! Strike or dash to finish it!',
        accent: 0xffd36b,
      });
    }

    this.broadcastHud();
    if (this.hp <= 0) this.defeatBoss();
    return true;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.aura
      .setPosition(this.x, this.y)
      .setTint(this.isVulnerable ? 0x2f9fe0 : 0x7a2bd0)
      .setAlpha((this.isVulnerable ? 0.75 : 0.48) + Math.sin(time * 0.006) * 0.08);
    if (this.defeated) return;

    const gs = this.scene as GameScene;
    if (!gs.player) return;

    if (!this.engaged && Math.abs(gs.player.x - this.x) < 380) this.engage(time);
    if (!this.engaged) return;

    const assistKey = input.consumeAssist();
    if (assistKey && this.phase === 3) this.triggerGuardianAssist(assistKey, time);
    if (this.defeated) return;

    this.resolveContact(time);
    if (this.defeated) return;

    if (time < this.stunUntil) {
      this.play('umbra-stagger', true);
      return;
    }
    if (this.tintTopLeft === 0x9fe6ff) this.clearTint();

    if (!this.airborne) {
      this.y = this.homeY + Math.sin(time * 0.0026) * 5;
      this.body.updateFromGameObject();
    }
    if (time < this.busyUntil) return;

    this.setFlipX(gs.player.x < this.x);
    if (time < this.vulnerableUntil) {
      this.play('umbra-open', true);
      this.nextAttackAt = Math.max(this.nextAttackAt, this.vulnerableUntil + PHASES[this.phase].rest);
      return;
    }
    this.play('umbra-idle', true);
    if (gs.player.dead) {
      this.nextAttackAt = time + 1400;
    } else if (time >= this.nextAttackAt) {
      const list = PHASES[this.phase].attacks;
      this.beginAttack(list[this.attackIndex++ % list.length], time);
    }
  }

  private engage(time: number): void {
    this.engaged = true;
    audio.playMusic(this.phase === 3 ? 'boss3' : this.phase === 2 ? 'boss2' : 'boss1');
    audio.playSfx('boss-roar');
    (this.scene as GameScene).shakeCamera(420, 0.005);
    this.nextAttackAt = time + 2300;
    const line = BOSS_INTRO_LINES[0];
    bus.emit('boss:intro', { name: 'UMBRA', title: 'The Dark King', line: line?.text ?? '' });
    this.broadcastHud();
  }

  private resolveContact(time: number): void {
    const gs = this.scene as GameScene;
    const p = gs.player.body;
    const b = this.body;
    const inset = 8;
    const touching =
      p.right > b.left + inset && p.left < b.right - inset && p.bottom > b.top + 6 && p.top < b.bottom;
    if (!touching || gs.player.dead) return;

    const stomping = p.velocity.y > 40 && p.bottom <= b.top + 30;
    if (gs.player.isDashing || stomping) {
      if (stomping) gs.player.bounce();
      if (this.isVulnerable) this.takeBossHit(1);
      else if (stomping) this.onStrike(1);
    } else if (time >= this.stunUntil && time >= this.vulnerableUntil) {
      gs.damagePlayerFromHazard('hit', this.x);
    }
  }

  /* ------------------------------------------------------------- attacks */

  private beginAttack(kind: Attack, time: number): void {
    const gs = this.scene as GameScene;
    const { windupMs, openMs } = PHASES[this.phase];
    const extra = kind === 'slam' ? 1000 : kind === 'rain' ? 900 : 420;
    this.busyUntil = time + windupMs + extra;
    this.play('umbra-windup');
    audio.playSfx('whoosh');
    gs.fxRing(this.x, this.y - 18, CRIMSON, 1.5, 0.3, windupMs);

    const after = (ms: number, fn: () => void) =>
      this.scene.time.delayedCall(ms, () => {
        if (this.active && !this.defeated && this.scene.time.now >= this.stunUntil) fn();
      });

    if (kind === 'fan') {
      after(windupMs, () => {
        this.swing();
        const dir = gs.player.x < this.x ? -1 : 1;
        const spread = this.phase === 1 ? [0.16, -0.12] : [0.26, 0.04, -0.2];
        const y = this.y + 22;
        for (const a of spread) {
          gs.spawnHazardProjectile(this.x + dir * 46, y, Math.cos(a) * 235 * dir, Math.sin(a) * 235, CRIMSON);
        }
      });
    } else if (kind === 'wave') {
      after(windupMs, () => {
        this.swing();
        this.shockwave(this.phase === 1 ? 215 : 250);
      });
    } else if (kind === 'slam') {
      after(windupMs, () => this.leapSlam());
    } else {
      after(windupMs, () => this.bladeRain());
    }

    after(windupMs + extra, () => {
      this.cutsThisOpening = 0;
      this.vulnerableUntil = this.scene.time.now + openMs;
    });
  }

  private swing(): void {
    this.setFlipX((this.scene as GameScene).player.x < this.x);
    this.play('umbra-slash');
    audio.playSfx('slash');
    (this.scene as GameScene).fxSlash(this.x, this.y, this.flipX ? -1 : 1, 1, CRIMSON, 1.7);
  }

  /** Two crests race along the floor. Jump them. */
  private shockwave(speed: number): void {
    const gs = this.scene as GameScene;
    gs.shakeCamera(160, 0.005);
    const floor = this.homeY + GROUND_Y;
    gs.spawnBurst(this.x, floor - 6, 0xc79bff, 14, TEX.fxShard);
    for (const dir of [-1, 1]) gs.spawnShockwave(this.x + dir * 40, floor, dir * speed);
  }

  /** Rises out of reach, tracks the hero with a marker, then crashes down. */
  private leapSlam(): void {
    const gs = this.scene as GameScene;
    this.airborne = true;
    audio.playSfx('whoosh');
    const floor = this.homeY + GROUND_Y;
    const marker = this.scene.add
      .ellipse(this.x, floor - 3, 110, 16, CRIMSON, 0.4)
      .setStrokeStyle(2, 0xffc9d0, 0.9)
      .setDepth(DEPTH.hazards + 1);
    const clampX = (x: number) => Phaser.Math.Clamp(x, this.arenaCenterX - 250, this.arenaCenterX + 250);
    const done = () => {
      marker.destroy();
      this.airborne = false;
    };
    this.once('destroy', () => marker.destroy());
    this.scene.tweens.add({
      targets: this,
      y: this.homeY - 170,
      duration: 260,
      ease: 'Cubic.easeOut',
      onUpdate: () => this.body.updateFromGameObject(),
    });
    this.scene.tweens.add({
      targets: [this, marker],
      x: clampX(gs.player.x + gs.player.body.velocity.x * 0.2),
      duration: 430,
      delay: 110,
      ease: 'Sine.easeInOut',
    });
    this.scene.tweens.add({
      targets: this,
      y: this.homeY,
      duration: 150,
      delay: 760,
      ease: 'Cubic.easeIn',
      onUpdate: () => this.body.updateFromGameObject(),
      onComplete: () => {
        done();
        if (!this.active || this.defeated) return;
        audio.playSfx('stomp');
        this.shockwave(225);
        gs.fxRing(this.x, floor - 10, 0xd7a8ff, 0.3, 2);
      },
    });
  }

  /** Columns of red light mark where blades will fall; the gaps are safe. */
  private bladeRain(): void {
    const gs = this.scene as GameScene;
    const floor = this.homeY + GROUND_Y;
    const left = this.arenaCenterX - 288;
    const offset = Math.random() * 70;
    for (let i = 0; i < 6; i++) {
      const x = left + offset + i * 100;
      const beam = this.scene.add
        .rectangle(x, floor, 22, 420, CRIMSON, 0.16)
        .setOrigin(0.5, 1)
        .setStrokeStyle(1, 0xffa0b0, 0.5)
        .setDepth(DEPTH.hazards);
      this.scene.tweens.add({
        targets: beam,
        alpha: { from: 0.3, to: 1 },
        duration: 130,
        yoyo: true,
        repeat: 1,
        onComplete: () => beam.destroy(),
      });
      this.scene.time.delayedCall(560 + i * 36, () => {
        if (this.active && !this.defeated) gs.spawnHazardProjectile(x, floor - 400, 0, 430, 0xb45cff);
      });
    }
  }

  private enragePulse(): void {
    const gs = this.scene as GameScene;
    audio.playSfx('boss-roar');
    gs.clearHazardProjectiles();
    gs.shakeCamera(380, 0.008);
    for (let i = 0; i < 3; i++) {
      this.scene.time.delayedCall(i * 110, () => {
        if (this.active) gs.fxRing(this.x, this.y - 10, i % 2 ? 0xb47bff : CRIMSON, 0.3, 4, 620);
      });
    }
  }

  private summonCourt(): void {
    const gs = this.scene as GameScene;
    const husk = new Walker(gs, this.arenaCenterX - 130, this.homeY + 30);
    const wraith = new Wraith(gs, this.arenaCenterX + 120, this.homeY - 90, 420);
    for (const minion of [husk, wraith]) gs.fxRing(minion.x, minion.y, 0xb47bff, 1.2, 0.2, 360);
  }

  /** Freeze him in place, core exposed. */
  private bind(ms: number): void {
    const now = this.scene.time.now;
    this.stunUntil = now + ms;
    this.vulnerableUntil = this.stunUntil;
    this.busyUntil = now;
    if (!this.airborne) this.setTint(0x9fe6ff);
  }

  private triggerGuardianAssist(slot: 1 | 2 | 3, time: number): void {
    if (time < this.assistCooldownUntil[slot]) return;
    this.assistCooldownUntil[slot] = time + 4200;

    const gs = this.scene as GameScene;
    const guardianMap: Record<1 | 2 | 3, Exclude<CharacterId, 'arin'>> = { 1: 'aqua', 2: 'frost', 3: 'ember' };
    const gId = guardianMap[slot];
    bus.emit('boss:assist', { guardian: gId, cooldownMs: 4200 });
    gs.fxAssist(gId, this.x);

    if (slot === 1) {
      audio.playSfx('ability-tide-pulse');
      gs.clearHazardProjectiles();
      gs.fxRing(this.x, this.y, 0x3fa9ff, 0.4, 4.2, 560);
      gs.spawnBurst(this.x, this.y, 0x3fa9ff, 18);
      this.vulnerableUntil = time + 3000;
      bus.emit('toast', { text: 'AQUA · The tide sweeps every blade away!', accent: 0x3fa9ff });
    } else if (slot === 2) {
      audio.playSfx('ability-freeze-ray');
      this.bind(2600);
      gs.spawnBurst(this.x, this.y, 0xbfefff, 20, TEX.fxShard);
      bus.emit('toast', { text: 'FROST · Umbra is frozen open!', accent: 0xbfefff });
    } else {
      audio.playSfx('ability-fire-blast');
      gs.fxRing(this.x, this.y, 0xff7a2f, 0.3, 2.6, 420);
      gs.spawnBurst(this.x, this.y, 0xff7a2f, 22);
      this.takeBossHit(2);
      bus.emit('toast', { text: 'EMBER · The forge hammer falls!', accent: 0xff7a2f });
    }
  }

  private broadcastHud(): void {
    bus.emit('boss:health', {
      hp: this.hp,
      maxHp: this.maxHp,
      phase: this.phase,
      name: 'Umbra, the Dark King',
      visible: !this.defeated,
    });
  }

  private defeatBoss(): void {
    if (this.defeated) return;
    this.defeated = true;
    this.body.enable = false;
    this.broadcastHud();
    this.scene.tweens.killTweensOf(this);
    this.play('umbra-stagger');
    audio.playSfx('boss-roar');
    audio.playSfx('unlock-fanfare');

    const gs = this.scene as GameScene;
    gs.clearHazardProjectiles();
    gs.slowMotion(900);
    gs.shakeCamera(900, 0.008);
    // The armour cracks apart in bursts of core light
    for (let i = 0; i < 6; i++) {
      this.scene.time.delayedCall(i * 130, () => {
        const x = this.x + (Math.random() - 0.5) * 70;
        const y = this.y + (Math.random() - 0.6) * 110;
        gs.spawnBurst(x, y, i % 2 ? 0xffd36b : 0x8ff4ff, 16, TEX.fxShard);
        gs.fxRing(x, y, i % 2 ? 0xffd36b : 0xffffff, 0.1, 1.6);
      });
    }
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 1.25,
      duration: 520,
      delay: 780,
      onStart: () => this.setTintFill(0xffffff),
      onComplete: () => {
        gs.completeFinalBossVictory();
        this.destroy();
      },
    });
  }
}
