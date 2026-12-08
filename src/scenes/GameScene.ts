import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createPlayer } from '@/content/player';
import { HintDirectorController } from '@/controllers/HintDirectorController';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import type { Coin } from '@/entities/Coin';
import type { Walker } from '@/entities/enemies/Walker';
import type { Enemy } from '@/entities/Enemy';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import type {
  CheckpointShrine,
  CrystalDashShrine,
  HeartCrystal,
  SecretShard,
} from '@/entities/mechanics/PickupsAndCheckpoints';
import type {
  AshBarrier,
  CrystalDashNode,
  CurrentChannel,
  IceFloorStrip,
  LavaCrustStrip,
  LavaPool,
  RunicSaw,
  WaterVolume,
} from '@/entities/mechanics/PuzzleObjects';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { CHARACTER_ORDER } from '@/models/characters';
import { CheckpointModel } from '@/models/checkpointModel';
import { MAX_LIVES_CAP, STARTING_LIVES } from '@/models/lifeModel';
import { router } from '@/routes/SceneRouter';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import type { CharacterId, ElementType, HazardSeverity, LevelDef, RunResult } from '@/types';
import { TuningPanel } from '@/ui/TuningPanel';
import { audio, type MusicTrackId } from '@/views/audio/AudioView';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  hearts: Phaser.Physics.Arcade.Group;
  secrets: Phaser.Physics.Arcade.Group;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  shrines: Phaser.Physics.Arcade.StaticGroup;
  crystalNodes: Phaser.Physics.Arcade.StaticGroup;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  hitHazards: Phaser.Physics.Arcade.Group;
  saws: Phaser.Physics.Arcade.Group;
  platforms: Phaser.Physics.Arcade.Group;
  hazardProjectiles: Phaser.Physics.Arcade.Group;
  iceBlocks: Phaser.Physics.Arcade.StaticGroup;
}

interface GameSceneData {
  levelId?: string;
  characterId?: CharacterId;
  fromCheckpoint?: boolean;
}

/**
 * Main Gameplay Scene (`src/scenes/GameScene.ts`):
 * Orchestrates world building, 4-Guardian abilities & ElementReactive puzzles,
 * checkpoints (respawn-in-place with zero crystal re-grind), Pip's HintDirector,
 * and Boss Umbra encounters.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;
  checkpoints!: CheckpointModel;
  hintDirector!: HintDirectorController;

  reactives: ElementReactive[] = [];
  waterVolumes: WaterVolume[] = [];
  softZones: CurrentChannel[] = [];
  iceStrips: IceFloorStrip[] = [];
  lavaCrusts: LavaCrustStrip[] = [];
  lavaPools: LavaPool[] = [];
  ashBarriers: AshBarrier[] = [];
  bossPhase3CheckpointReached = false;

  private linkedTargets = new Map<string, Array<() => void>>();
  private activeIceBlocks: Phaser.GameObjects.GameObject[] = [];
  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  private platformPrev = new Map<Phaser.GameObjects.GameObject, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? (gameState.currentLevelId || '1-1');
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.reactives = [];
    this.waterVolumes = [];
    this.softZones = [];
    this.iceStrips = [];
    this.lavaCrusts = [];
    this.lavaPools = [];
    this.ashBarriers = [];
    this.linkedTargets.clear();
    this.activeIceBlocks = [];
    this.platformPrev.clear();

    const hero: CharacterId = data.characterId ?? def.character ?? gameState.activeCharacter ?? 'arin';
    if (!data.fromCheckpoint) {
      this.bossPhase3CheckpointReached = false;
      gameState.startLevel(def.id, hero);
    } else {
      gameState.setCharacter(hero);
    }

    gameState.totalLevelCrystals =
      def.objects?.filter((o) => o.type === 'coin' || o.type === 'pickup.crystal').length ?? 0;

    input.clearTransient();
    this.physics.world.gravity.y = TUNING.gravity;

    const themeName = def.theme ?? 'forest';
    const theme = resolveTheme(themeName);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE, { vignette: true });
    audio.playMusic(this.musicForTheme(themeName));

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      hearts: this.physics.add.group({ allowGravity: false }),
      secrets: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
      shrines: this.physics.add.staticGroup(),
      crystalNodes: this.physics.add.staticGroup(),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      hitHazards: this.physics.add.group({ allowGravity: false }),
      saws: this.physics.add.group({ allowGravity: false }),
      platforms: this.physics.add.group({ allowGravity: false }),
      hazardProjectiles: this.physics.add.group({ allowGravity: false }),
      iceBlocks: this.physics.add.staticGroup(),
    };

    const cpTiles = (def.objects ?? [])
      .filter((o) => o.type === 'checkpoint.shrine')
      .slice(0, 3)
      .map((o) => ({ x: o.x, y: o.y }));
    this.checkpoints = new CheckpointModel(def.playerStart, cpTiles);
    if (gameState.activeCheckpointIndex >= 0) {
      this.checkpoints.activate(gameState.activeCheckpointIndex);
    }

    this.level = new LevelManager(this, def);
    this.level.build();

    const spawnTile = this.checkpoints.respawnTile();
    const spawn = this.level.tileToWorld(spawnTile.x, spawnTile.y);
    this.player = createPlayer(this, spawn.x, spawn.y, hero);

    this.hintDirector = new HintDirectorController(this, def, this.checkpoints);

    this.setupCamera();
    this.setupCollisions();

    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    const offSettings = bus.on('settings:changed', () => this.applyCameraSensitivity());

    this.events.once('shutdown', () => {
      offSettings();
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
      this.clearIceBlocks();
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    gameState.tickLevelTime(delta);

    // Update environmental flags before player step
    this.player.inWater = this.waterVolumes.some((w) =>
      w.containsPoint(this.player.x, this.player.y),
    );
    this.player.onIceFloor = this.iceStrips.some((s) =>
      s.isUnderPlayer(this.player.x, this.player.body.bottom),
    );
    for (const cz of this.softZones) {
      if (cz.containsPlayer(this.player.x, this.player.y)) {
        this.player.externalPushX += cz.pushX;
        this.player.externalPushY += cz.pushY;
      }
    }

    this.player.update(time, delta);
    this.updateCameraLookAhead();
    this.carryRiders();
    this.hintDirector.update(time, delta);

    // Lava crust check (requires Ember Heat Aura Q)
    for (const crust of this.lavaCrusts) {
      if (crust.isBurningPlayer(this, time)) {
        this.damagePlayerFromHazard('hit', crust.x);
        break;
      }
    }

    // Rising lava update
    for (const lava of this.lavaPools) {
      lava.tickLava(this, delta);
    }

    // Bottomless pit check
    if (this.player.y > this.level.heightPx + 96) {
      this.triggerLethalRespawn(time);
    }
  }

  /* --------------------------------------------------- Element & Link APIs */

  registerReactive(obj: ElementReactive): void {
    this.reactives.push(obj);
  }

  registerLinkedTarget(linkId: string, callback: () => void): void {
    const list = this.linkedTargets.get(linkId) ?? [];
    list.push(callback);
    this.linkedTargets.set(linkId, list);
  }

  fireLink(linkId: string): void {
    const list = this.linkedTargets.get(linkId) ?? [];
    for (const cb of list) cb();
  }

  notifyAbilityUnlocked(message: string): void {
    bus.emit('character:changed', { characterId: this.player.characterId });
    bus.emit('toast', { text: message, accent: 0x5ee7ff });
  }

  /** Called when the player dashes (Crystal Dash / Flame Dash interactions). */
  onPlayerDash(element: ElementType): void {
    // Check nearby ElementReactive nodes along dash start/arc
    this.pulseReactivesInRadius(this.player.x + this.player.direction * 34, this.player.y, 62, element, false);
  }

  /** Executes primary (`E`) or secondary (`Q`) active abilities per Guardian (§7). */
  executeGuardianAbility(abilityId: string, element: ElementType, facing: number): void {
    const px = this.player.x;
    const py = this.player.y;

    if (abilityId === 'tide-pulse') {
      // Radial Aqua water wave
      const ring = this.add
        .circle(px, py, 16, 0x3fa9ff, 0.35)
        .setStrokeStyle(3, 0x7fd8ff, 0.95)
        .setDepth(DEPTH.effects);
      this.tweens.add({
        targets: ring,
        scale: 5.5,
        alpha: 0,
        duration: 300,
        onComplete: () => ring.destroy(),
      });
      this.pulseReactivesInRadius(px, py, 118, 'water', true);
      return;
    }

    if (abilityId === 'ice-block') {
      // Spawn temporary ice platform (max 2 active, melts over 4 s — §7)
      while (this.activeIceBlocks.length >= 2) {
        const oldest = this.activeIceBlocks.shift();
        oldest?.destroy();
      }
      const bx = px + facing * 42;
      const by = py + 12;
      const block = this.physics.add
        .staticImage(bx, by, TEX.iceBlock)
        .setDepth(DEPTH.platforms);
      this.groups.iceBlocks.add(block);
      this.activeIceBlocks.push(block);

      this.tweens.add({
        targets: block,
        alpha: 0.25,
        delay: 3000,
        duration: 1000,
        onComplete: () => {
          const idx = this.activeIceBlocks.indexOf(block);
          if (idx >= 0) this.activeIceBlocks.splice(idx, 1);
          block.destroy();
        },
      });
      return;
    }

    // Freeze Ray (`E`) or Fire Blast (`E`) projectile
    const color = element === 'ice' ? 0xbfefff : 0xff7a2f;
    const speed = element === 'ice' ? 520 : 440;
    const orb = this.add.circle(px + facing * 18, py - 2, 7, color, 1).setDepth(DEPTH.projectiles);
    this.physics.add.existing(orb);
    const body = orb.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocityX(facing * speed);

    const startX = orb.x;
    const step = () => {
      if (!orb.active) return;
      if (Math.abs(orb.x - startX) > 360 || this.level.isSolidAt(orb.x, orb.y)) {
        // Check right at impact point so solid reactive walls (ObsidianWall / FreezableWaterfall) receive the hit!
        this.pulseReactivesInRadius(orb.x, orb.y, 44, element, true);
        orb.destroy();
        return;
      }
      if (this.pulseReactivesInRadius(orb.x, orb.y, 28, element, true, true)) {
        orb.destroy();
      }
    };
    this.events.on('update', step);
    orb.once('destroy', () => this.events.off('update', step));
  }

  private pulseReactivesInRadius(
    x: number,
    y: number,
    radius: number,
    element: ElementType,
    fizzleOnWrong: boolean,
    stopOnFirst = false,
  ): boolean {
    let anyTouched = false;
    for (const r of this.reactives) {
      if (!r.active) continue;
      const dist = Phaser.Math.Distance.Between(x, y, r.x, r.y);
      if (dist <= radius) {
        anyTouched = true;
        const ok = r.onElement(element, { x, y });
        if (ok) {
          this.spawnBurst(r.x, r.y, 0xffffff, 8);
        } else if (fizzleOnWrong) {
          // Wrong element = unmistakable fizzle puff & clink (§7)
          audio.playSfx('fizzle');
          this.spawnBurst(r.x, r.y, 0x9b94c9, 6);
          bus.emit('ability:fizzle', { x: r.x, y: r.y, attempted: element });
        }
        if (stopOnFirst) return true;
      }
    }
    return anyTouched;
  }

  spawnHazardProjectile(x: number, y: number, vx: number, vy: number, color: number): void {
    const shot = this.add.circle(x, y, 6, color, 1).setDepth(DEPTH.projectiles);
    shot.setStrokeStyle(2, 0xffffff, 0.85);
    this.physics.add.existing(shot);
    this.groups.hazardProjectiles.add(shot);
    const body = shot.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(vx, vy);

    this.time.delayedCall(3800, () => {
      if (shot.active) shot.destroy();
    });
  }

  clearHazardProjectiles(): void {
    this.groups.hazardProjectiles.clear(true, true);
  }

  private clearIceBlocks(): void {
    this.activeIceBlocks.forEach((b) => b.destroy());
    this.activeIceBlocks = [];
  }

  /* ------------------------------------------------------------- setup */

  private musicForTheme(themeName: string): MusicTrackId {
    switch (themeName) {
      case 'cavern':
      case 'cave':
        return 'cavern';
      case 'aqueduct':
        return 'aqueduct';
      case 'citadel':
        return 'citadel';
      case 'inferno':
        return 'inferno';
      default:
        return 'forest';
    }
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    const lerp = this.cameraLerpValue();
    cam.startFollow(this.player, true, lerp, lerp);
    cam.setDeadzone(120, 84);
    if (!save.settings.reducedMotion) {
      cam.fadeIn(180, 20, 18, 40);
    }
  }

  /** Camera follow speed scaled by Settings → Camera Sensitivity. */
  private cameraLerpValue(): number {
    const sens = save.settings.cameraSensitivity ?? 1;
    return Phaser.Math.Clamp(TUNING.cameraLerp * sens, 0.02, 1);
  }

  private applyCameraSensitivity(): void {
    if (!this.cameras?.main) return;
    const lerp = this.cameraLerpValue();
    this.cameras.main.setLerp(lerp, lerp);
  }

  private updateCameraLookAhead(): void {
    const targetOffset = -this.player.direction * TUNING.cameraLookAheadPx;
    this.cameras.main.followOffset.x = Phaser.Math.Linear(
      this.cameras.main.followOffset.x,
      targetOffset,
      0.08,
    );
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.iceBlocks);

    // Frozen saws & frozen walkers act as solid platforms (§7)
    this.physics.add.collider(
      this.player,
      this.groups.saws,
      undefined,
      (_p, sawObj) => (sawObj as RunicSaw).isFrozen,
    );
    this.physics.add.overlap(this.player, this.groups.saws, (_p, sawObj) => {
      const saw = sawObj as RunicSaw;
      if (!saw.isFrozen) this.damagePlayerFromHazard('hit', saw.x);
    });

    // Thin ash barriers: Flame Dash burns through them, normal walk is blocked
    for (const barrier of this.ashBarriers) {
      this.physics.add.collider(
        this.player,
        barrier,
        (_p, bObj) => {
          const ash = bObj as AshBarrier;
          if (this.player.isDashing && this.player.characterId === 'ember') {
            audio.playSfx('ability-flame-dash');
            this.spawnBurst(ash.x, ash.y, 0xff7a2f, 12);
            ash.destroy();
          }
        },
        () => !(this.player.isDashing && this.player.characterId === 'ember'),
      );
    }

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.hearts, (_p, object) => {
      const h = object as HeartCrystal;
      if (h.collect()) this.spawnBurst(h.x, h.y, 0xff5a6e, 10);
    });

    this.physics.add.overlap(this.player, this.groups.secrets, (_p, object) => {
      const s = object as SecretShard;
      if (s.collect(this.levelDef.id)) this.spawnBurst(s.x, s.y, 0xffd36b, 14);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as CheckpointShrine);
    });

    this.physics.add.overlap(this.player, this.groups.shrines, (_p, object) => {
      (object as CrystalDashShrine).awaken(this);
    });

    this.physics.add.overlap(this.player, this.groups.crystalNodes, (_p, object) => {
      const node = object as CrystalDashNode;
      if (this.player.isDashing) node.triggerPulse();
    });

    this.physics.add.collider(
      this.player,
      this.groups.enemies,
      undefined,
      (_p, eObj) => Boolean((eObj as Walker).isFrozen),
    );

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.triggerLethalRespawn(this.time.now);
    });

    this.physics.add.overlap(this.player, this.groups.hitHazards, (_p, hObj) => {
      const hz = hObj as unknown as { x?: number };
      this.damagePlayerFromHazard('hit', hz.x ?? this.player.x);
    });

    this.physics.add.overlap(this.player, this.groups.hazardProjectiles, (_p, proj) => {
      const pObj = proj as Phaser.GameObjects.Arc;
      const sx = pObj.x;
      pObj.destroy();
      this.damagePlayerFromHazard('hit', sx);
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) {
        this.scene.restart({
          levelId: this.levelDef.id,
          characterId: this.player.characterId,
          fromCheckpoint: true,
        });
      }
    });
    this.input.keyboard?.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.cycleUnlockedGuardianInStage();
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  private cycleUnlockedGuardianInStage(): void {
    const unlocked = CHARACTER_ORDER.filter((id) => save.isCharacterUnlocked(id));
    if (unlocked.length <= 1) return;
    const nextIdx = (unlocked.indexOf(this.player.characterId) + 1) % unlocked.length;
    const nextChar = unlocked[nextIdx];
    this.player.setCharacter(nextChar);
    audio.playSfx('ui-confirm');
    bus.emit('toast', { text: `Switched to ${this.player.characterConfig.name}!` });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    audio.playSfx('crystal');
    gameState.addCoin(1);
    this.spawnBurst(coin.x, coin.y, 0x5ee7ff, 6);
  }

  private handleCheckpoint(shrine: CheckpointShrine): void {
    const first = this.checkpoints.activate(shrine.checkpointIndex);
    shrine.setActivatedVisual();
    gameState.activeCheckpointIndex = this.checkpoints.currentIndex;

    if (first) {
      audio.playSfx('checkpoint');
      this.hintDirector.onCheckpointActivated();
      this.spawnBurst(shrine.x, shrine.y - 12, 0x5ee7ff, 14);
      bus.emit('checkpoint:activated', {
        index: this.checkpoints.currentIndex,
        total: this.checkpoints.total,
        x: shrine.x,
        y: shrine.y,
      });
      bus.emit('toast', { text: 'Checkpoint Shrine Lit!' });
    }
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;
    if ((enemy as Walker).isFrozen) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      audio.playSfx('stomp');
      gameState.addScore(enemy.points);
      this.spawnBurst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.shakeCamera(70, 0.0035);
      return;
    }

    this.damagePlayerFromHazard('hit', enemy.x);
  }

  damagePlayerFromHazard(severity: HazardSeverity, fromX: number): void {
    if (this.dying || this.finished) return;
    const now = this.time.now;
    if (this.player.isInvulnerable(now)) return;

    if (severity === 'hit' && this.player.consumeBubbleShield()) {
      return;
    }

    if (!this.player.hurt(fromX, now)) return;
    this.triggerHitStop(false);
    this.shakeCamera(110, 0.005);
    this.spawnBurst(this.player.x, this.player.y, 0xff5a6e, 6);

    const outcome = gameState.applyHazardDamage(severity, false);
    if (outcome.isGameOver) {
      this.checkpoints.recordDeath();
      this.dying = true;
      const deathX = this.player.x;
      const deathY = this.player.y;
      this.player.kill();
      this.time.delayedCall(620, () => this.handleDeath(true, deathX, deathY, now));
    }
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.spawnBurst(spring.x, spring.y - 8, 0x5ee7ff, 6);
  }

  /* --------------------------------------------------- respawn & state */

  private triggerLethalRespawn(nowMs: number): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    const deathX = this.player.x;
    const deathY = this.player.y;
    this.player.kill();
    this.shakeCamera(140, 0.008);

    const outcome = gameState.applyHazardDamage('lethal', false);
    this.checkpoints.recordDeath();

    this.time.delayedCall(580, () =>
      this.handleDeath(outcome.isGameOver, deathX, deathY, nowMs),
    );
  }

  /**
   * After every death the player chooses (or Settings → On Death auto-picks):
   * respawn at the last lit Checkpoint Shrine, or restart the stage from the beginning.
   */
  private handleDeath(outOfHearts: boolean, deathX: number, deathY: number, nowMs: number): void {
    if (this.finished) return;
    this.hintDirector.onPlayerDeath(deathX, deathY, nowMs);

    const action = save.settings.deathAction ?? 'ask';
    if (action === 'checkpoint') {
      this.respawnFromCheckpoint(outOfHearts);
      return;
    }
    if (action === 'restart') {
      this.restartFromBeginning();
      return;
    }

    this.scene.pause();
    this.scene.launch(SCENES.DEATH, {
      outOfHearts,
      lives: gameState.lives,
      checkpointIndex: this.checkpoints.currentIndex,
      totalCheckpoints: this.checkpoints.total,
    });
    this.scene.bringToTop(SCENES.DEATH);
  }

  /** Respawn in place at the last activated checkpoint (or the stage start), keeping crystals. */
  respawnFromCheckpoint(refillHearts: boolean): void {
    if (this.finished) return;
    if (refillHearts || gameState.lives <= 0) {
      gameState.lives = STARTING_LIVES;
      bus.emit('lives:changed', { lives: gameState.lives, maxLives: MAX_LIVES_CAP, delta: 0 });
    }
    // Safe in-place respawn (§10.3): resets cooldowns, temporary ice blocks, rising lava,
    // and flushes input without wiping crystals.
    this.dying = false;
    this.clearIceBlocks();
    this.clearHazardProjectiles();
    this.lavaPools.forEach((l) => l.resetLava());

    const tile = this.checkpoints.respawnTile();
    const worldPos = this.level.tileToWorld(tile.x, tile.y);
    this.player.respawnAt(worldPos.x, worldPos.y, this.time.now);
    if (!save.settings.reducedMotion) {
      this.cameras.main.flash(140, 94, 231, 255);
    }
  }

  /** Restart the current stage from its very beginning with full hearts. */
  restartFromBeginning(): void {
    gameState.startLevel(this.levelDef.id, this.player.characterId);
    this.scene.restart({ levelId: this.levelDef.id, characterId: this.player.characterId });
  }

  /** Leave the stage after a death and return to the World Map. */
  quitToWorldMap(): void {
    gameState.reset();
    this.scene.stop(SCENES.HUD);
    router.transitionTo(this, SCENES.LEVEL_SELECT, undefined, 'fade', 130);
  }

  completeLevelWithGuardianUnlock(guardian: Exclude<CharacterId, 'arin'>): void {
    this.completeLevel(guardian, false);
  }

  completeFinalBossVictory(): void {
    this.completeLevel(undefined, true);
  }

  private completeLevel(
    unlockedGuardian?: Exclude<CharacterId, 'arin'>,
    victoryEnding = false,
  ): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordLevelCompletion(this.levelDef.id, {
      crystals: gameState.levelCoins,
      totalCrystals: gameState.totalLevelCrystals,
      score: gameState.score,
      secretFound: gameState.secretFoundInLevel,
      timeMs: Math.round(gameState.levelElapsedMs),
      deaths: gameState.levelDeaths,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    const unlockTarget =
      unlockedGuardian ??
      (this.levelDef.unlocksCharacter && this.levelDef.unlocksCharacter !== 'arin'
        ? this.levelDef.unlocksCharacter
        : undefined);
    if (unlockTarget) {
      save.unlockCharacter(unlockTarget);
    }

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.spawnBurst(this.player.x, this.player.y - 24, 0x5ee7ff, 18);
    if (!save.settings.reducedMotion) {
      this.cameras.main.flash(160, 255, 255, 255);
    }

    this.time.delayedCall(380, () =>
      this.finishRun('complete', unlockTarget, victoryEnding || Boolean(this.levelDef.isBossLevel)),
    );
  }

  private finishRun(
    outcome: RunResult['outcome'],
    unlockedGuardian?: Exclude<CharacterId, 'arin'>,
    victoryEnding = false,
  ): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.levelCoins || gameState.coins,
      totalCrystals: gameState.totalLevelCrystals,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      deaths: gameState.levelDeaths,
      timeMs: Math.round(gameState.levelElapsedMs),
      secretFound: gameState.secretFoundInLevel,
      unlockedCharacter: unlockedGuardian,
      victoryEnding,
    };

    this.scene.stop(SCENES.HUD);

    if (outcome === 'complete' && unlockedGuardian) {
      router.transitionTo(
        this,
        SCENES.UNLOCK_SEQUENCE,
        { guardian: unlockedGuardian, result },
        'crystal-shard',
        160,
      );
      return;
    }

    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* --------------------------------------------------- platform carry */

  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<Phaser.GameObjects.GameObject>();

    const carrierLists = [
      ...this.groups.platforms.getChildren(),
      ...this.groups.saws.getChildren().filter((s) => (s as RunicSaw).isFrozen),
    ];

    for (const child of carrierLists) {
      const platform = child as Phaser.Physics.Arcade.Image;
      const platformBody = platform.body as Phaser.Physics.Arcade.Body | undefined;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ----------------------------------------------------------- effects */

  triggerHitStop(bossHit: boolean): void {
    if (save.settings.reducedMotion) return;
    const ms = bossHit ? TUNING.bossHitStopMs : TUNING.hitStopMs;
    if (ms <= 0) return;
    this.physics.world.pause();
    setTimeout(() => {
      if (this.scene.isActive() && this.physics?.world) {
        this.physics.world.resume();
      }
    }, ms);
  }

  private shakeCamera(durationMs: number, intensity: number): void {
    const mode = save.settings.screenShake;
    if (mode === 'off' || save.settings.reducedMotion) return;
    const mult = mode === 'low' ? 0.45 : 1;
    this.cameras.main.shake(durationMs, intensity * mult);
  }

  spawnBurst(x: number, y: number, tint: number, quantity: number): void {
    if (save.settings.reducedMotion) return;
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 380,
      gravityY: 500,
      scale: { start: 0.85, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(Math.min(22, quantity));
    this.time.delayedCall(500, () => emitter.destroy());
  }
}
