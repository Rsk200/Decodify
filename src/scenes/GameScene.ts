import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createPlayer } from '@/content/player';
import { HintDirectorController } from '@/controllers/HintDirectorController';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { RENDER_SCALE } from '@/core/hd';
import { TEX } from '@/core/textures';
import type { UmbraBoss } from '@/entities/boss/UmbraBoss';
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
import { CHARACTERS, CHARACTER_ORDER } from '@/models/characters';
import { CheckpointModel } from '@/models/checkpointModel';
import { MAX_LIVES_CAP, STARTING_LIVES } from '@/models/lifeModel';
import { router } from '@/routes/SceneRouter';
import { CameraRig } from '@/systems/CameraRig';
import { Effects } from '@/systems/Effects';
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
  boss?: UmbraBoss;

  private rig?: CameraRig;
  private fx!: Effects;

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
    this.boss = undefined;
    this.fx = new Effects(this);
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
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE, { vignette: true, foreground: true });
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

    this.events.once('shutdown', () => {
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
    this.rig?.update(
      {
        x: this.player.x,
        y: this.player.y,
        direction: this.player.direction,
        velocityY: this.player.body.velocity.y,
      },
      delta,
      this.boss?.inCombat ? this.boss.x : undefined,
    );
    this.updateDeflectedShots();
    if (gameState.combo.tick(time)) bus.emit('combo:changed', { count: 0, multiplier: 1 });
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
      this.fxRing(px, py - 8, 0x3fa9ff, 0.3, 2.9, 380);
      this.fxRing(px, py - 8, 0xdffaff, 0.15, 2.3, 300);
      this.spawnBurst(px, py - 8, 0x7fd8ff, 16);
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
    const orb = this.add
      .image(px + facing * 22, py - 10, TEX.fxBolt)
      .setTint(color)
      .setFlipX(facing < 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.projectiles);
    const trail = this.add
      .particles(0, 0, element === 'ice' ? TEX.fxShard : TEX.particle, {
        follow: orb,
        speed: { min: 8, max: 46 },
        lifespan: 320,
        frequency: 18,
        rotate: { min: 0, max: 360 },
        scale: { start: element === 'ice' ? 0.7 : 1.2, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint: element === 'ice' ? [0xffffff, 0xbfefff] : [0xffd35a, 0xff7a2f, 0xff4a1a],
        blendMode: Phaser.BlendModes.ADD,
      })
      .setDepth(DEPTH.projectiles - 1);
    orb.once('destroy', () => {
      trail.stop();
      this.time.delayedCall(360, () => trail.destroy());
    });
    this.fxRing(orb.x, orb.y, color, 0.1, 0.7, 200);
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
        this.spawnBurst(orb.x, orb.y, color, 12, element === 'ice' ? TEX.fxShard : TEX.particle);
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
      const box = r.reactBounds?.();
      const dist = box
        ? Math.hypot(x - Phaser.Math.Clamp(x, box.left, box.right), y - Phaser.Math.Clamp(y, box.top, box.bottom))
        : Phaser.Math.Distance.Between(x, y, r.x, r.y);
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
    const shot = this.add.image(x, y, TEX.fxOrb).setTint(color, 0xffffff, 0xffffff, color).setDepth(DEPTH.projectiles);
    this.tweens.add({ targets: shot, angle: vx < 0 ? -360 : 360, duration: 700, repeat: -1 });
    this.physics.add.existing(shot);
    this.groups.hazardProjectiles.add(shot);
    const body = shot.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(14, 14);
    body.setVelocity(vx, vy);

    this.time.delayedCall(3800, () => {
      if (shot.active) shot.destroy();
    });
  }

  /** A crest of shadow racing along the floor (Umbra's shockwave). */
  spawnShockwave(x: number, floorY: number, vx: number): void {
    const crest = this.add
      .image(x, floorY - 12, TEX.fxSlash)
      .setRotation(-Math.PI / 2)
      .setTint(0xc46bff)
      .setScale(0.42)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.projectiles);
    this.physics.add.existing(crest);
    this.groups.hazardProjectiles.add(crest);
    const body = crest.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(48, 56);
    body.setVelocity(vx, 0);
    const trail = this.add
      .particles(0, 0, TEX.fxShard, {
        follow: crest,
        followOffset: { x: 0, y: 10 },
        speedY: { min: -120, max: -30 },
        speedX: { min: -30, max: 30 },
        lifespan: 340,
        frequency: 22,
        rotate: { min: 0, max: 360 },
        scale: { start: 0.9, end: 0 },
        tint: [0xb45cff, 0x5a2bab, 0xffc9f0],
      })
      .setDepth(DEPTH.projectiles - 1);
    crest.once('destroy', () => {
      trail.stop();
      this.time.delayedCall(400, () => trail.destroy());
    });
    this.time.delayedCall(1900, () => {
      if (crest.active) crest.destroy();
    });
  }

  /* ------------------------------------------------------------- melee */

  /** Called by the Player at the active frame of a swing. */
  resolveStrike(step: 1 | 2, facing: number): void {
    const px = this.player.x;
    const py = this.player.y - 12;
    const reach = step === 2 ? 66 : 58;
    const box = new Phaser.Geom.Rectangle(facing > 0 ? px - 10 : px - reach, py - 42, reach + 10, 76);
    const touches = (b: { x: number; y: number; width: number; height: number }) =>
      Phaser.Geom.Intersects.RectangleToRectangle(box, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height));

    for (const obj of [...this.groups.enemies.getChildren()]) {
      const enemy = obj as Enemy;
      if (enemy.alive && enemy.body && touches(enemy.body)) this.strikeEnemy(enemy, step, px);
    }

    for (const obj of this.groups.hazardProjectiles.getChildren()) {
      const shot = obj as Phaser.GameObjects.Image;
      const body = shot.body as Phaser.Physics.Arcade.Body | null;
      if (!body || shot.getData('deflected') || !touches(body)) continue;
      this.deflect(shot, body, facing);
    }

    if (this.boss?.inCombat && touches(this.boss.body)) {
      const b = this.boss.body;
      const hx = Phaser.Math.Clamp(px + facing * 44, b.left + 8, b.right - 8);
      const wounded = this.boss.onStrike(1);
      this.fx.impact(hx, py, wounded ? 0x8ff4ff : 0xffd36b);
      if (wounded) this.scoreHit(150, hx, py - 30);
      else if (!this.boss.isVulnerable) this.player.body.setVelocityX(-facing * 150);
    }
  }

  /** Damage an enemy from any source and pay out the combo score. */
  strikeEnemy(enemy: Enemy, damage: number, fromX: number): void {
    const result = enemy.hit(damage, fromX);
    if (result === 'ignored') return;
    const y = enemy.y - 6;
    if (result === 'blocked') {
      this.fx.impact(enemy.x + Math.sign(fromX - enemy.x) * 18, y - 12, 0xffd36b);
      this.player.body.setVelocityX(Math.sign(fromX - enemy.x) * 190);
      return;
    }
    this.fx.impact(enemy.x, y, 0xffffff);
    this.triggerHitStop(false);
    audio.playSfx(result === 'killed' ? 'stomp' : 'hit');
    this.shakeCamera(80, result === 'killed' ? 0.0045 : 0.0025);
    this.scoreHit(result === 'killed' ? enemy.points : 25, enemy.x, enemy.y - 34);
  }

  private scoreHit(points: number, x: number, y: number): void {
    const earned = gameState.combo.hit(this.time.now, points);
    gameState.addScore(earned);
    this.fx.floatText(x, y, `+${earned}`, '#ffe6a8', 14 + gameState.combo.multiplier * 2);
    bus.emit('combo:changed', { count: gameState.combo.count, multiplier: gameState.combo.multiplier });
  }

  private deflect(shot: Phaser.GameObjects.Image, body: Phaser.Physics.Arcade.Body, facing: number): void {
    shot.setData('deflected', true).setTint(0x8ff4ff);
    const target = this.boss?.inCombat ? this.boss : undefined;
    const speed = Math.max(420, body.velocity.length() * 1.7);
    const angle = target ? Math.atan2(target.y - 10 - shot.y, target.x - shot.x) : facing > 0 ? 0 : Math.PI;
    body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    audio.playSfx('deflect');
    this.triggerHitStop(false);
    this.fx.impact(shot.x, shot.y, 0x8ff4ff);
    this.fxRing(shot.x, shot.y, 0x8ff4ff, 0.1, 1, 220);
    this.scoreHit(60, shot.x, shot.y - 22);
  }

  private updateDeflectedShots(): void {
    for (const obj of [...this.groups.hazardProjectiles.getChildren()]) {
      const shot = obj as Phaser.GameObjects.Image;
      if (!shot.getData('deflected')) continue;
      if (this.boss?.inCombat && this.boss.reactBounds().contains(shot.x, shot.y)) {
        this.boss.onDeflected();
        shot.destroy();
        continue;
      }
      const enemy = (this.groups.enemies.getChildren() as Enemy[]).find(
        (e) => e.alive && Math.hypot(e.x - shot.x, e.y - 8 - shot.y) < 34,
      );
      if (enemy) {
        this.strikeEnemy(enemy, 2, enemy.x);
        shot.destroy();
      }
    }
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
    this.rig = new CameraRig(cam, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    this.rig.snapTo({ x: this.player.x, y: this.player.y, direction: 1, velocityY: 0 });
    if (!save.settings.reducedMotion) cam.fadeIn(220, 8, 6, 18);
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
      const pObj = proj as Phaser.GameObjects.Image;
      if (pObj.getData('deflected') || this.player.isInvulnerable(this.time.now)) return;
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
        // The throne portal stays sealed until Umbra falls
        if (!this.boss) this.completeLevel();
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
    this.fxRing(coin.x, coin.y, 0x8ff4ff, 0.1, 0.5, 220);
  }

  private handleCheckpoint(shrine: CheckpointShrine): void {
    const first = this.checkpoints.activate(shrine.checkpointIndex);
    shrine.setActivatedVisual();
    gameState.activeCheckpointIndex = this.checkpoints.currentIndex;

    if (first) {
      audio.playSfx('checkpoint');
      this.hintDirector.onCheckpointActivated();
      this.spawnBurst(shrine.x, shrine.y - 22, 0x5ee7ff, 16, TEX.fxShard);
      this.fxRing(shrine.x, shrine.y - 22, 0x8ff4ff, 0.2, 2.2, 520);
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
      player.bounce();
      if (enemy.stompable) {
        this.strikeEnemy(enemy, 2, enemy.x);
      } else {
        audio.playSfx('clang');
        this.fx.impact(player.x, player.body.bottom, 0xffd36b);
      }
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
    gameState.combo.break();
    bus.emit('combo:changed', { count: 0, multiplier: 1 });
    this.triggerHitStop(false);
    this.shakeCamera(140, 0.007);
    this.spawnBurst(this.player.x, this.player.y - 10, 0xff5a6e, 12, TEX.fxShard);
    if (!save.settings.reducedMotion) this.cameras.main.flash(120, 120, 10, 30);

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
    this.rig?.snapTo({ x: worldPos.x, y: worldPos.y, direction: this.player.direction, velocityY: 0 });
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
      bestCombo: gameState.combo.best,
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
      bestCombo: gameState.combo.best,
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

  shakeCamera(durationMs: number, intensity: number): void {
    const mode = save.settings.screenShake;
    if (mode === 'off' || save.settings.reducedMotion) return;
    const mult = mode === 'low' ? 0.45 : 1;
    this.cameras.main.shake(durationMs, (intensity * mult) / RENDER_SCALE);
  }

  /** Brief bullet-time for the biggest story beats. */
  slowMotion(ms: number): void {
    if (save.settings.reducedMotion) return;
    this.physics.world.timeScale = 3;
    setTimeout(() => {
      if (this.physics?.world) this.physics.world.timeScale = 1;
    }, ms);
  }

  spawnBurst(x: number, y: number, tint: number, quantity: number, texture: string = TEX.particle): void {
    this.fx.burst(x, y, tint, quantity, texture);
  }

  fxRing(x: number, y: number, tint: number, from: number, to: number, ms = 320): void {
    this.fx.ring(x, y, tint, from, to, ms);
  }

  fxSlash(x: number, y: number, facing: number, step: number, tint: number, size = 1): void {
    this.fx.slash(x, y, facing, step, tint, size);
  }

  fxDash(x: number, y: number, dx: number, dy: number, tint: number): void {
    this.fx.dash(x, y, dx, dy, tint);
  }

  fxAssist(guardian: Exclude<CharacterId, 'arin'>, bossX: number): void {
    const side = this.player.x < bossX ? -1 : 1;
    this.fx.assist(guardian, CHARACTERS[guardian].accent, bossX + side * 78, this.player.y, -side);
  }
}
