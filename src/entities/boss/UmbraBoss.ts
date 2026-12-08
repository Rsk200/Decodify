import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Walker } from '@/entities/enemies/Walker';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId, ElementType } from '@/types';
import { audio } from '@/views/audio/AudioView';
import type { GameScene } from '@/scenes/GameScene';

/**
 * 3-Phase Final Boss: Umbra, the Dark King (`boss.umbra` — §12.2 L5):
 *
 *  - Phase 1 (Shadow Blades, HP 12 -> 8): telegraphed shadow sweeps & orbs; vulnerable
 *    when core glows cyan after each attack.
 *  - Phase 2 (Shattered Arena, HP 8 -> 4): summons shadow minions & lava hazards;
 *    saves a mid-boss Phase Checkpoint when entering Phase 3!
 *  - Phase 3 (Guardian Call, HP 4 -> 0): press `1` (Aqua), `2` (Frost), or `3` (Ember)
 *    for cooldown-based Guardian assists; at 1 HP remaining, Arin awakens as the
 *    Crystal Guardian for the readable finishing strike!
 */
export class UmbraBoss
  extends Phaser.Physics.Arcade.Sprite
  implements ElementReactive
{
  declare body: Phaser.Physics.Arcade.Body;
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['fire', 'crystal', 'ice', 'water'];

  readonly maxHp = 12;
  hp = 12;
  phase: 1 | 2 | 3 = 1;
  defeated = false;

  private readonly arenaCenterX: number;
  private readonly homeY: number;
  private vulnerableUntil = 0;
  private stunUntil = 0;
  private nextAttackAt = 1600;
  private hitCooldownUntil = 0;
  private assistCooldownUntil: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  private arinAwakened = false;
  private engaged = false;

  constructor(scene: GameScene, x: number, y: number, startPhase3 = false) {
    super(scene, x, y - 16, TEX.umbra, 0);
    this.arenaCenterX = x;
    this.homeY = y - 16;

    if (startPhase3) {
      this.hp = 4;
      this.phase = 3;
    }

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.registerReactive(this);

    this.setDepth(DEPTH.enemies + 2);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(42, 54);
    this.body.setOffset(11, 8);
    this.play('umbra-idle');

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

  onElement(element: ElementType): boolean {
    if (this.defeated) return true;
    if (element === 'ice') {
      this.stunUntil = this.scene.time.now + 2400;
      this.vulnerableUntil = this.stunUntil;
      this.setTint(0xbfefff);
      return true;
    }
    if (this.isVulnerable || element === 'fire' || element === 'crystal') {
      this.takeBossHit(1);
      return true;
    }
    return false;
  }

  takeBossHit(damage = 1): boolean {
    const now = this.scene.time.now;
    if (this.defeated || now < this.hitCooldownUntil) return false;
    this.hitCooldownUntil = now + 450;

    const gs = this.scene as GameScene;
    this.hp = Math.max(0, this.hp - damage);
    audio.playSfx('boss-hit');
    gs.triggerHitStop(true);
    gs.spawnBurst(this.x, this.y, 0x5ee7ff, 14);
    this.setTint(0xffffff);
    this.scene.time.delayedCall(140, () => {
      if (this.active) this.clearTint();
    });

    // Phase transitions
    if (this.hp <= 8 && this.phase === 1) {
      this.phase = 2;
      audio.playMusic('boss2');
      audio.playSfx('boss-roar');
      bus.emit('toast', {
        text: 'Phase 2 · Shattered Arena! Watch for Shadow Minions!',
        accent: 0xff7a2f,
      });
      this.summonMinion();
    }

    if (this.hp <= 4 && this.phase < 3) {
      this.phase = 3;
      gs.bossPhase3CheckpointReached = true;
      audio.playMusic('boss3');
      audio.playSfx('unlock-fanfare');
      bus.emit('toast', {
        text: 'Phase 3 · GUARDIAN CALL! Press [1] Aqua · [2] Frost · [3] Ember for Assists!',
        accent: 0x5ee7ff,
      });
    }

    if (this.hp === 1 && !this.arinAwakened) {
      this.arinAwakened = true;
      save.unlockCrystalDash();
      gs.player.setCharacter('arin');
      gs.player.refillDash();
      bus.emit('toast', {
        text: 'The Core chooses ARIN as the Crystal Guardian! Dash (SHIFT) into Umbra to finish!',
        accent: 0xffd36b,
      });
    }

    this.broadcastHud();

    if (this.hp <= 0) {
      this.defeatBoss();
    }
    return true;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.defeated) return;

    const gs = this.scene as GameScene;
    if (!gs.player) return;

    const dist = Math.abs(gs.player.x - this.x);
    if (!this.engaged && dist < 440) {
      this.engaged = true;
      audio.playMusic(this.phase === 3 ? 'boss3' : 'boss1');
      audio.playSfx('boss-roar');
      this.broadcastHud();
    }
    if (!this.engaged) return;

    // Handle Phase 3 Guardian Call Assists (1 = Aqua, 2 = Frost, 3 = Ember)
    const assistKey = input.consumeAssist();
    if (assistKey && this.phase === 3) {
      this.triggerGuardianAssist(assistKey, time);
    }

    // Contact check with player
    const overlap = Phaser.Geom.Intersects.RectangleToRectangle(
      this.getBounds(),
      gs.player.getBounds(),
    );
    if (overlap) {
      const stomping =
        gs.player.body.velocity.y > 40 && gs.player.body.bottom <= this.body.top + 22;
      if (gs.player.isDashing || stomping) {
        if (stomping) gs.player.bounce();
        this.takeBossHit(1);
      } else if (time >= this.stunUntil) {
        gs.damagePlayerFromHazard('hit', this.x);
      }
    }

    if (time < this.stunUntil) return;

    this.play(this.isVulnerable ? 'umbra-vulnerable' : 'umbra-idle', true);
    this.setFlipX(gs.player.x > this.x);

    // Smooth hover motion
    this.y = this.homeY + Math.sin(time * 0.003) * 10;
    this.body.updateFromGameObject();

    if (time >= this.nextAttackAt) {
      const cadence = this.phase === 1 ? 3000 : this.phase === 2 ? 2500 : 2200;
      this.nextAttackAt = time + cadence;
      this.performTelegraphedAttack(time);
    }
  }

  private performTelegraphedAttack(time: number): void {
    const gs = this.scene as GameScene;
    // >= 420 ms crimson telegraph flash before attack (§10.2)
    this.setTint(0xff5a6e);

    const warnRing = this.scene.add
      .circle(this.x, this.y, 38, 0xff5a6e, 0.25)
      .setDepth(DEPTH.effects);
    this.scene.tweens.add({
      targets: warnRing,
      scale: 1.5,
      alpha: 0,
      duration: 420,
      onComplete: () => warnRing.destroy(),
    });

    this.scene.time.delayedCall(420, () => {
      if (!this.active || this.defeated || !gs.player) return;
      this.clearTint();

      const dir = gs.player.x < this.x ? -1 : 1;
      // Shadow Blade orb fan
      const angles = this.phase === 1 ? [0, -0.22] : [0, -0.25, 0.2];
      for (const ang of angles) {
        const vx = Math.cos(ang) * 230 * dir;
        const vy = Math.sin(ang) * 200;
        gs.spawnHazardProjectile(this.x + dir * 24, this.y, vx, vy, 0x9b5de5);
      }

      // Horizontal reposition sweep
      const targetX = Phaser.Math.Clamp(
        this.arenaCenterX + (Math.random() > 0.5 ? 110 : -110),
        this.arenaCenterX - 160,
        this.arenaCenterX + 160,
      );
      this.scene.tweens.add({
        targets: this,
        x: targetX,
        duration: 420,
        ease: 'Sine.easeInOut',
      });

      // Core glows vulnerable for 2.3 s after attack
      this.vulnerableUntil = time + 2700;
    });
  }

  private summonMinion(): void {
    const gs = this.scene as GameScene;
    const minion = new Walker(gs, this.arenaCenterX - 96, this.homeY + 16);
    minion.setTint(0x9b5de5);
  }

  private triggerGuardianAssist(slot: 1 | 2 | 3, time: number): void {
    if (time < this.assistCooldownUntil[slot]) return;
    this.assistCooldownUntil[slot] = time + 4200;

    const gs = this.scene as GameScene;
    const guardianMap: Record<1 | 2 | 3, CharacterId> = { 1: 'aqua', 2: 'frost', 3: 'ember' };
    const gId = guardianMap[slot];
    bus.emit('boss:assist', { guardian: gId, cooldownMs: 4200 });

    if (slot === 1) {
      // Aqua: Cleansing Tide Wave clears projectiles & stuns briefly
      audio.playSfx('ability-tide-pulse');
      gs.clearHazardProjectiles();
      gs.spawnBurst(this.x, this.y, 0x3fa9ff, 16);
      this.vulnerableUntil = time + 3000;
      bus.emit('toast', { text: 'Aqua Assist · Tide Wave cleared all Shadow Blades!' });
    } else if (slot === 2) {
      // Frost: Glacier Bind freezes Umbra solid for 2.6 s
      audio.playSfx('ability-freeze-ray');
      this.stunUntil = time + 2600;
      this.vulnerableUntil = this.stunUntil;
      this.setTint(0xbfefff);
      gs.spawnBurst(this.x, this.y, 0xbfefff, 16);
      bus.emit('toast', { text: 'Frost Assist · Umbra frozen open!' });
    } else {
      // Ember: Forge Meteor strikes Umbra for 2 damage
      audio.playSfx('ability-fire-blast');
      gs.spawnBurst(this.x, this.y, 0xff7a2f, 20);
      this.takeBossHit(2);
      bus.emit('toast', { text: 'Ember Assist · Forge Volley scorched Umbra!' });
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
    audio.playSfx('unlock-fanfare');

    const gs = this.scene as GameScene;
    gs.clearHazardProjectiles();
    gs.spawnBurst(this.x, this.y, 0xffd36b, 28);

    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 1.5,
      duration: 650,
      onComplete: () => {
        gs.completeFinalBossVictory();
        this.destroy();
      },
    });
  }
}
