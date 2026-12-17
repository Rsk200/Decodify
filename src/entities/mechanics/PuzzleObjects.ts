import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX, biomeForTheme } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { ElementReactive } from '@/entities/mechanics/ElementReactive';
import {
  LAVA,
  WATER,
  addGlow,
  dressBridge,
  dressCascade,
  dressCrust,
  dressFlow,
  dressGate,
  dressIceFloor,
  dressLiquid,
  standOn,
  staticBox,
} from '@/entities/mechanics/surfaces';
import { save } from '@/systems/SaveManager';
import type { ElementType } from '@/types';
import { audio } from '@/views/audio/AudioView';
import type { GameScene } from '@/scenes/GameScene';

/* ============================================================================
 * L1 & L2 — FOREST & CRYSTAL CAVERNS (Arin · Crystal)
 * ========================================================================== */

/**
 * Crumbling Vine Plank (`platform.crumbling` — L1 chase set-piece):
 * Telegraphs with a 360 ms shake (>= 250 ms rule), collapses for 2.6 s, then regrows.
 */
export class CrumblingPlatform extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private stateKey: 'idle' | 'shaking' | 'gone' = 'idle';
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.platformVine);
    if (biomeForTheme(scene.levelDef.theme) === 'inferno') this.setTint(0xc08068);
    this.homeX = x;
    this.homeY = y;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.platforms.add(this);

    this.setDepth(DEPTH.platforms);
    this.body.setImmovable(true);
    this.body.setSize(96, 14, false);
    this.body.setOffset(0, 4);
    this.body.setAllowGravity(false);
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    const gs = this.scene as GameScene;
    if (!gs.player || this.stateKey !== 'idle') return;
    const pb = gs.player.body;
    const standing =
      pb.blocked.down &&
      Math.abs(pb.bottom - this.body.top) <= 8 &&
      pb.right > this.body.left &&
      pb.left < this.body.right;

    if (standing) {
      this.stateKey = 'shaking';
      this.scene.tweens.add({
        targets: this,
        x: { from: this.homeX - 2, to: this.homeX + 2 },
        duration: 45,
        yoyo: true,
        repeat: 7,
        onComplete: () => {
          if (!this.active) return;
          this.stateKey = 'gone';
          this.setPosition(this.homeX, this.homeY);
          this.setAlpha(0.14);
          (this.scene as GameScene).spawnBurst(this.homeX, this.homeY, 0xa9793f, 12, TEX.fxShard);
          this.body.enable = false;
          this.scene.time.delayedCall(2600, () => {
            if (!this.active) return;
            this.stateKey = 'idle';
            this.setAlpha(1);
            this.body.enable = true;
          });
        },
      });
    }
  }
}

/**
 * Telegraphed Falling Stalactite (`stalactite.falling` — L2):
 * Shakes and drops dust for 420 ms (>= 250 ms telegraph) before falling.
 */
export class FallingStalactite extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private phase: 'hanging' | 'telegraph' | 'falling' | 'cooldown' = 'hanging';
  private readonly homeX: number;
  private readonly homeY: number;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.stalactite);
    this.homeX = x;
    this.homeY = y;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.hitHazards.add(this);

    this.setOrigin(0.5, 0.4).setDepth(DEPTH.hazards);
    if (save.settings.colorBlindOutlines) this.setTint(0xff5a6e);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(16, 30, false);
    this.body.setOffset(8, 8);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    const gs = this.scene as GameScene;
    if (!gs.player) return;

    if (this.phase === 'hanging') {
      const dx = Math.abs(gs.player.x - this.x);
      const dy = gs.player.y - this.y;
      if (dx < 68 && dy > 16 && dy < 280) {
        this.phase = 'telegraph';
        gs.spawnBurst(this.x, this.y - 8, 0xb9b4e0, 5);
        this.scene.tweens.add({
          targets: this,
          x: { from: this.homeX - 2, to: this.homeX + 2 },
          duration: 50,
          yoyo: true,
          repeat: 7,
          onComplete: () => {
            if (!this.active) return;
            this.phase = 'falling';
            this.x = this.homeX;
            this.body.setVelocityY(360);
          },
        });
      }
    } else if (this.phase === 'falling') {
      if (this.y > this.homeY + 320 || gs.level.isSolidAt(this.x, this.y + 14)) {
        this.phase = 'cooldown';
        audio.playSfx('stomp');
        gs.spawnBurst(this.x, this.y + 10, 0x8f95d6, 14, TEX.fxShard);
        this.body.setVelocity(0, 0);
        this.setVisible(false);
        this.body.enable = false;
        this.scene.time.delayedCall(2800, () => {
          if (!this.active) return;
          this.setPosition(this.homeX, this.homeY).setVisible(true);
          this.body.enable = true;
          this.phase = 'hanging';
        });
      }
    }
  }
}

/**
 * Crystal Dash Refresh & Resonance Node (`crystal.node` — L2):
 * Recharges Arin's air dash on overlap/crystal hit and triggers linked bridges or prisons!
 */
export class CrystalDashNode
  extends Phaser.Physics.Arcade.Image
  implements ElementReactive
{
  declare body: Phaser.Physics.Arcade.StaticBody;
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['crystal'];
  private readonly linkId?: string;
  private cooldownUntil = 0;
  private pulsedLink = false;

  constructor(scene: GameScene, x: number, y: number, linkId?: string) {
    super(scene, x, y, TEX.crystalNode);
    this.linkId = linkId;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.crystalNodes.add(this);
    scene.registerReactive(this);

    this.setDepth(DEPTH.items);
    staticBox(this, 40, 44, x, y + 22);
    addGlow(this, 0x5ee7ff, 0.9, 0.55, DEPTH.items - 1);
    if (!save.settings.reducedMotion) {
      scene.tweens.add({ targets: this, angle: 90, duration: 2600, repeat: -1 });
    }
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    this.triggerPulse();
    return true;
  }

  triggerPulse(): void {
    const now = this.scene.time.now;
    const gs = this.scene as GameScene;
    gs.player.refillDash();
    if (now < this.cooldownUntil) return;
    this.cooldownUntil = now + 700;

    audio.playSfx('ability-crystal-dash');
    gs.fxRing(this.x, this.y, 0x8ff4ff, 0.2, 1.7);
    gs.spawnBurst(this.x, this.y, 0x8ff4ff, 12, TEX.fxShard);
    this.setTint(0xffd36b);
    this.scene.time.delayedCall(500, () => {
      if (this.active) this.clearTint();
    });

    if (this.linkId && !this.pulsedLink) {
      this.pulsedLink = true;
      gs.fireLink(this.linkId);
    }
  }
}

/**
 * Toggleable Light / Stone Bridge (`crystal.bridge` — L2 & L5):
 * Appears solid when its `linkId` is activated by a Crystal Node or Brazier Switch!
 */
export class CrystalBridge extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private activeSolid: boolean;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: { widthTiles?: number; linkId: string; startOpen?: boolean; color?: number },
  ) {
    const w = (options.widthTiles ?? 3) * GAME.TILE_SIZE;
    const col = options.color ?? 0x5ee7ff;
    super(scene, x, y, w, 16, col, options.startOpen ? 0.88 : 0.18);
    this.activeSolid = Boolean(options.startOpen);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.level.solids.add(this);
    this.body.enable = this.activeSolid;
    dressBridge(this, col, () => this.activeSolid);

    scene.registerLinkedTarget(options.linkId, () => this.toggle(true));
  }

  toggle(solid: boolean): void {
    this.activeSolid = solid;
    this.body.enable = solid;
  }
}

/**
 * Fake Cavern Wall (`wall.fake` — L2 secret chamber):
 * Fades translucent when the player walks into it.
 */
export class FakeIllusionWall extends Phaser.GameObjects.Rectangle {
  constructor(scene: GameScene, x: number, y: number, widthTiles = 2, heightTiles = 3) {
    super(
      scene,
      x,
      y,
      widthTiles * GAME.TILE_SIZE,
      heightTiles * GAME.TILE_SIZE,
      0x221d3f,
      0.96,
    );
    scene.add.existing(this);
    this.setVisible(false);
    const terrain = `${biomeForTheme(scene.levelDef.theme)}-terrain`;
    const veil = scene.add.container(0, 0).setDepth(DEPTH.foregroundDecor - 2);
    for (let i = 0; i < widthTiles; i++) {
      for (let j = 0; j < heightTiles; j++) {
        const px = x + (i - (widthTiles - 1) / 2) * GAME.TILE_SIZE;
        const py = y + (j - (heightTiles - 1) / 2) * GAME.TILE_SIZE;
        veil.add(scene.add.image(px, py, terrain, `b${i % 8},${j % 8}`).setTint(0xb8b2d0));
      }
    }

    const check = () => {
      if (!this.active || !scene.player) return;
      const b = this.getBounds();
      const inside = Phaser.Geom.Rectangle.Contains(b, scene.player.x, scene.player.y);
      veil.setAlpha(Phaser.Math.Linear(veil.alpha, inside ? 0.12 : 1, 0.16));
    };
    scene.events.on('update', check);
    scene.events.once('shutdown', () => scene.events.off('update', check));
  }
}

/* ============================================================================
 * L3 — SUNKEN AQUEDUCT (Aqua · Water)
 * ========================================================================== */

/**
 * Swimmable Water Volume (`water.volume` — L3):
 * Raises or lowers smoothly when pulsed by Aqua's Tide Pulse (`E`) or a linked valve!
 */
export class WaterVolume
  extends Phaser.GameObjects.Rectangle
  implements ElementReactive
{
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['water'];
  readonly linkId: string;
  private isHigh = false;
  private readonly lowY: number;
  private readonly highY: number;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: { widthTiles?: number; heightTiles?: number; raiseTiles?: number; linkId?: string; startHigh?: boolean },
  ) {
    const w = (options.widthTiles ?? 6) * GAME.TILE_SIZE;
    const h = (options.heightTiles ?? 4) * GAME.TILE_SIZE;
    super(scene, x, y, w, h, 0x2b8cff, 0.34);

    this.linkId = options.linkId ?? 'water-default';
    const raisePx = (options.raiseTiles ?? 3) * GAME.TILE_SIZE;
    this.lowY = y;
    this.highY = y - raisePx;
    this.isHigh = Boolean(options.startHigh);
    if (this.isHigh) this.y = this.highY;

    scene.add.existing(this);
    dressLiquid(this, WATER, DEPTH.effects - 2);
    scene.waterVolumes.push(this);
    scene.registerReactive(this);
    scene.registerLinkedTarget(this.linkId, () => this.toggleLevel());
  }

  get surfaceY(): number {
    return this.y - this.height / 2;
  }

  containsPoint(px: number, py: number): boolean {
    return (
      px >= this.x - this.width / 2 &&
      px <= this.x + this.width / 2 &&
      py >= this.y - this.height / 2 &&
      py <= this.y + this.height / 2
    );
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    this.toggleLevel();
    return true;
  }

  toggleLevel(): void {
    this.isHigh = !this.isHigh;
    const targetY = this.isHigh ? this.highY : this.lowY;
    this.scene.tweens.add({
      targets: this,
      y: targetY,
      duration: 420,
      ease: 'Sine.easeInOut',
    });
  }
}

/**
 * Aqueduct Tide Valve (`water.valve` — L3):
 * Responds to Aqua's Tide Pulse (`E`) and toggles all water volumes & sluice gates with `linkId`.
 */
export class WaterValve
  extends Phaser.Physics.Arcade.Image
  implements ElementReactive
{
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['water'];
  private readonly linkId: string;

  constructor(scene: GameScene, x: number, y: number, linkId = 'water-default') {
    super(scene, x, y, TEX.waterValve);
    this.linkId = linkId;
    scene.add.existing(this);
    this.setDepth(DEPTH.items);
    addGlow(this, 0x3fa9ff, 0.9, 0.5, DEPTH.items - 1);
    scene.registerReactive(this);
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    audio.playSfx('ability-tide-pulse');
    this.scene.tweens.add({ targets: this, angle: this.angle + 180, duration: 320 });
    (this.scene as GameScene).fireLink(this.linkId);
    return true;
  }
}

/**
 * Buoyant Raft (`platform.floating` — L3 twist):
 * Floats automatically at the surface height of its linked `WaterVolume`.
 */
export class FloatingRaft extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  private readonly linkId: string;

  constructor(scene: GameScene, x: number, y: number, linkId = 'water-default') {
    super(scene, x, y, TEX.platformRaft);
    this.linkId = linkId;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.platforms.add(this);

    this.setDepth(DEPTH.platforms);
    this.body.setSize(96, 16, false);
    this.body.setOffset(0, 4);
    this.body.setImmovable(true);
    this.body.setAllowGravity(false);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    const gs = this.scene as GameScene;
    const water = gs.waterVolumes.find((w) => w.linkId === this.linkId);
    if (water) {
      this.y = water.surfaceY + 6;
      this.body.updateFromGameObject();
    }
  }
}

/**
 * Mechanical Sluice Gate (`gate.sluice` — L3, L4, L5):
 * Opens or closes when its `linkId` fires (supports `startOpen` for L3 raise/lower twist!).
 */
export class SluiceGate extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private isOpen: boolean;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: { heightTiles?: number; linkId: string; startOpen?: boolean; accent?: number },
  ) {
    const h = (options.heightTiles ?? 3) * GAME.TILE_SIZE;
    super(scene, x, y, 24, h, 0x263b59, options.startOpen ? 0.2 : 0.96);
    this.isOpen = Boolean(options.startOpen);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.level.solids.add(this);
    this.body.enable = !this.isOpen;
    dressGate(this, options.accent ?? 0x3fa9ff, () => this.isOpen);

    scene.registerLinkedTarget(options.linkId, () => {
      this.isOpen = !this.isOpen;
      this.body.enable = !this.isOpen;
      audio.playSfx('clang');
    });
  }
}

/**
 * Shadow Fire-Pot Hazard (`hazard.firepot` — L3):
 * Deals hit damage until extinguished by Aqua's Tide Pulse (`E`).
 */
export class FirePotHazard
  extends Phaser.Physics.Arcade.Image
  implements ElementReactive
{
  declare body: Phaser.Physics.Arcade.Body;
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['water'];
  private lit = true;
  private readonly flare: Phaser.GameObjects.Image;
  private readonly linkId?: string;

  constructor(scene: GameScene, x: number, y: number, linkId?: string) {
    super(scene, x, y, TEX.firepotLit);
    this.linkId = linkId;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.hitHazards.add(this);
    scene.registerReactive(this);

    standOn(this, y + 16).setDepth(DEPTH.hazards);
    this.flare = addGlow(this, 0xff7a2f, 1.2, 0.6, DEPTH.hazards - 1);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(22, 32, false);
    this.body.setOffset(5, 6);
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    if (!this.lit) return true;
    this.lit = false;
    this.setTexture(TEX.firepotOut);
    this.flare.setVisible(false);
    (this.scene as GameScene).spawnBurst(this.x, this.y - 8, 0xdfe9f2, 12);
    this.body.enable = false;
    if (this.linkId) (this.scene as GameScene).fireLink(this.linkId);
    return true;
  }
}

/**
 * Directional Water Current / Soft Wind (`current.channel` — §10.2 Soft table):
 * Applies velocity push only; never damages hearts.
 */
export class CurrentChannel extends Phaser.GameObjects.Rectangle {
  readonly pushX: number;
  readonly pushY: number;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: { widthTiles?: number; heightTiles?: number; pushX?: number; pushY?: number; color?: number },
  ) {
    const w = (options.widthTiles ?? 4) * GAME.TILE_SIZE;
    const h = (options.heightTiles ?? 2) * GAME.TILE_SIZE;
    super(scene, x, y, w, h, options.color ?? 0x3fa9ff, 0.14);
    this.pushX = options.pushX ?? 110;
    this.pushY = options.pushY ?? 0;

    scene.add.existing(this);
    dressFlow(this, options.color ?? 0xbff1ff, this.pushX, this.pushY, () => 0.5);
    scene.softZones.push(this);
  }

  containsPlayer(px: number, py: number): boolean {
    return (
      px >= this.x - this.width / 2 &&
      px <= this.x + this.width / 2 &&
      py >= this.y - this.height / 2 &&
      py <= this.y + this.height / 2
    );
  }
}

/**
 * Spitting Scale-Fish (`enemy.spitter` — L3 Bubble Shield puzzle):
 * Telegraphs for 360 ms before firing a dart blocked by Aqua's Bubble Shield (`Q`).
 */
export class SpitterEnemy extends Enemy implements ElementReactive {
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['ice', 'fire'];
  private nextShotAt = 1600;
  private frozenUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.spitter, 0);
    this.setOrigin(30 / 64, 29 / 56).play('spitter-move');
    this.hp = 2;
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(28, 26, false);
    this.body.setOffset(16, 16);
    this.points = 120;
    scene.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    scene.registerReactive(this);
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    if (element === 'ice') {
      this.frozenUntil = this.scene.time.now + 3000;
      this.setTint(0xbfefff);
      return true;
    }
    (this.scene as GameScene).strikeEnemy(this, 2, this.x);
    return true;
  }

  protected tick(time: number): void {
    if (time < this.frozenUntil) return;
    if (this.tintTopLeft === 0xbfefff) this.clearTint();

    const gs = this.scene as GameScene;
    if (!gs.player) return;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, gs.player.x, gs.player.y);
    this.setFlipX(gs.player.x > this.x);

    if (dist < 340 && time >= this.nextShotAt) {
      this.nextShotAt = time + 2300;
      // 360 ms telegraph glow before firing (§10.2 >= 250 ms)
      this.setTint(0xffd36b);
      this.scene.time.delayedCall(360, () => {
        if (!this.active || !this.alive) return;
        this.clearTint();
        const dir = gs.player.x < this.x ? -1 : 1;
        gs.spawnHazardProjectile(this.x + dir * 18, this.y, dir * 210, 0, 0xff5a6e);
      });
    }
  }
}

/* ============================================================================
 * L4 — FROZEN CITADEL (Frost · Ice)
 * ========================================================================== */

/**
 * Slick Ice Floor (`floor.ice` — L4):
 * Flags `player.onIceFloor = true` while standing above it.
 */
export class IceFloorStrip extends Phaser.GameObjects.Rectangle {
  constructor(scene: GameScene, x: number, y: number, widthTiles = 5) {
    super(scene, x, y - 13, widthTiles * GAME.TILE_SIZE, 6, 0xd9f7ff, 0.72);
    scene.add.existing(this);
    dressIceFloor(this);
    scene.iceStrips.push(this);
  }

  isUnderPlayer(px: number, bottomY: number): boolean {
    return (
      px >= this.x - this.width / 2 &&
      px <= this.x + this.width / 2 &&
      Math.abs(bottomY - this.y) <= 18
    );
  }
}

/**
 * Freezable Waterfall (`waterfall.freezable` — L4):
 * Freezes into a solid climbable ice column for 3.5 s when hit by Frost's Freeze Ray (`E`).
 */
export class FreezableWaterfall
  extends Phaser.GameObjects.Rectangle
  implements ElementReactive
{
  declare body: Phaser.Physics.Arcade.StaticBody;
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['ice'];
  private unfreezeTimer?: Phaser.Time.TimerEvent;

  constructor(scene: GameScene, x: number, y: number, heightTiles = 4) {
    super(scene, x, y, 28, heightTiles * GAME.TILE_SIZE, 0x3fa9ff, 0.42);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.level.solids.add(this);
    scene.registerReactive(this);

    this.body.enable = false;
    dressCascade(this, () => this.body.enable);
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    this.unfreezeTimer?.remove(false);
    this.body.enable = true;
    (this.scene as GameScene).spawnBurst(this.x, this.y, 0xdff6ff, 16, TEX.fxShard);
    audio.playSfx('ability-freeze-ray');

    this.unfreezeTimer = this.scene.time.delayedCall(3500, () => {
      if (!this.active) return;
      this.body.enable = false;
    });
    return true;
  }
}

/**
 * Moving Runic Saw (`hazard.saw` — L4 twist):
 * Deals hit damage while spinning, but Frost's Freeze Ray (`E`) freezes it mid-arc
 * for 3.2 s turning it into a solid platform step!
 */
export class RunicSaw
  extends Phaser.Physics.Arcade.Sprite
  implements ElementReactive
{
  declare body: Phaser.Physics.Arcade.Body;
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['ice'];
  private frozenUntil = 0;
  private readonly startX: number;
  private readonly startY: number;
  private readonly dxPx: number;
  private readonly dyPx: number;
  private t = 0;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: { dx?: number; dy?: number; speed?: number },
  ) {
    super(scene, x, y, TEX.saw);
    this.startX = x;
    this.startY = y;
    this.dxPx = (options.dx ?? 3) * GAME.TILE_SIZE;
    this.dyPx = (options.dy ?? 0) * GAME.TILE_SIZE;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.saws.add(this);
    scene.registerReactive(this);

    this.setDepth(DEPTH.hazards + 1);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(30, 30);
    const rail = scene.add.graphics().setDepth(DEPTH.decorBack);
    rail.lineStyle(5, 0x141226, 0.9).lineBetween(x, y, x + this.dxPx, y + this.dyPx);
    rail.lineStyle(1.5, 0x8d97bb, 0.9).lineBetween(x, y, x + this.dxPx, y + this.dyPx);
    for (const [rx, ry] of [[x, y], [x + this.dxPx, y + this.dyPx]]) {
      rail.fillStyle(0x8d97bb, 1).fillCircle(rx, ry, 5).fillStyle(0xff4d6a, 1).fillCircle(rx, ry, 2);
    }
  }

  get isFrozen(): boolean {
    return this.scene.time.now < this.frozenUntil;
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    this.frozenUntil = this.scene.time.now + 3200;
    this.setTexture(TEX.sawFrozen);
    this.setAngle(0);
    audio.playSfx('ability-freeze-ray');
    return true;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (time < this.frozenUntil) {
      this.body.setVelocity(0, 0);
      return;
    }
    if (this.texture.key !== TEX.saw) this.setTexture(TEX.saw);
    this.angle += delta * 0.6;
    this.t += delta * 0.0022;
    const factor = (Math.sin(this.t) + 1) * 0.5;
    this.setPosition(this.startX + this.dxPx * factor, this.startY + this.dyPx * factor);
    this.body.updateFromGameObject();
  }
}

/**
 * Timed Blizzard Gust (`hazard.blizzard` — L4):
 * Telegraphs snow direction for 500 ms before pushing horizontally for 1.8 s (soft push only).
 */
export class BlizzardGustZone extends Phaser.GameObjects.Rectangle {
  private activeGust = false;
  private gust = 0;
  readonly pushX: number;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: { widthTiles?: number; heightTiles?: number; dir?: -1 | 1 },
  ) {
    const w = (options.widthTiles ?? 6) * GAME.TILE_SIZE;
    const h = (options.heightTiles ?? 4) * GAME.TILE_SIZE;
    super(scene, x, y, w, h, 0xbfefff, 0.05);
    this.pushX = (options.dir ?? -1) * 125;

    scene.add.existing(this);
    dressFlow(this, 0xf2fbff, this.pushX, 0, () => this.gust);

    const cycle = scene.time.addEvent({
      delay: 3600,
      loop: true,
      callback: () => {
        if (!this.active) return;
        // 500 ms visual telegraph
        this.gust = 0.35;
        scene.time.delayedCall(500, () => {
          if (!this.active) return;
          this.activeGust = true;
          this.gust = 1;
          scene.time.delayedCall(1700, () => {
            if (!this.active) return;
            this.activeGust = false;
            this.gust = 0;
          });
        });
      },
    });
    scene.events.once('shutdown', () => cycle.remove(false));

    const applyWind = () => {
      if (!this.activeGust || !scene.player) return;
      const px = scene.player.x;
      const py = scene.player.y;
      if (
        px >= this.x - this.width / 2 &&
        px <= this.x + this.width / 2 &&
        py >= this.y - this.height / 2 &&
        py <= this.y + this.height / 2
      ) {
        scene.player.externalPushX += this.pushX;
      }
    };
    scene.events.on('update', applyWind);
    scene.events.once('shutdown', () => scene.events.off('update', applyWind));
  }
}

/* ============================================================================
 * L5 — THE KING'S INFERNO (Ember · Fire)
 * ========================================================================== */

/**
 * Cracked Obsidian / Ice Blocker Wall (`wall.obsidian` / `wall.ice` — L4 & L5):
 * Shatters permanently when hit by Fire Blast (`E`).
 */
export class ObsidianWall
  extends Phaser.Physics.Arcade.Image
  implements ElementReactive
{
  declare body: Phaser.Physics.Arcade.StaticBody;
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['fire'];

  constructor(scene: GameScene, x: number, y: number, icy = false) {
    super(scene, x, y - 16, TEX.obsidianWall);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.level.solids.add(this);
    scene.registerReactive(this);

    if (icy) this.setTint(0xbfefff);
    this.setDepth(DEPTH.platforms);
    staticBox(this, 34, 64, x, y + 16);
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    audio.playSfx('stomp');
    (this.scene as GameScene).spawnBurst(this.x, this.y, 0xff7a2f, 18, TEX.fxShard);
    (this.scene as GameScene).shakeCamera(120, 0.004);
    this.destroy();
    return true;
  }
}

/**
 * Forge Brazier Switch (`brazier.switch` — L5):
 * Lights when struck by Ember's Fire Blast (`E`) and triggers `linkId`.
 */
export class BrazierSwitch
  extends Phaser.Physics.Arcade.Image
  implements ElementReactive
{
  readonly isElementReactive = true as const;
  readonly acceptedElements: readonly ElementType[] = ['fire'];
  private lit = false;
  private readonly linkId: string;

  constructor(scene: GameScene, x: number, y: number, linkId: string) {
    super(scene, x, y, TEX.brazierOff);
    this.linkId = linkId;
    scene.add.existing(this);
    standOn(this, y + 16).setDepth(DEPTH.items);
    scene.registerReactive(this);
  }

  onElement(element: ElementType): boolean {
    if (!this.acceptedElements.includes(element)) return false;
    if (this.lit) return true;
    this.lit = true;
    this.setTexture(TEX.brazierOn);
    addGlow(this, 0xff8a2f, 1.5, 0.75, DEPTH.items - 1);
    audio.playSfx('checkpoint');
    (this.scene as GameScene).fireLink(this.linkId);
    return true;
  }
}

/**
 * Cooled Lava Crust (`lava.crust` — L5):
 * Solid platform that burns bare feet (`hit` damage) unless Ember's Heat Aura (`Q`) is active!
 */
export class LavaCrustStrip extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: GameScene, x: number, y: number, widthTiles = 4) {
    const w = widthTiles * GAME.TILE_SIZE;
    super(scene, x, y, w, 20, 0x5c1d18, 0.96);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.level.solids.add(this);
    scene.lavaCrusts.push(this);

    dressCrust(this);
  }

  isBurningPlayer(scene: GameScene, time: number): boolean {
    const p = scene.player;
    if (!p || p.hasHeatAura(time)) return false;
    const b = p.body;
    return (
      b.blocked.down &&
      Math.abs(b.bottom - (this.y - this.height / 2)) <= 8 &&
      b.right > this.x - this.width / 2 &&
      b.left < this.x + this.width / 2
    );
  }
}

/**
 * Thin Ash Barrier (`barrier.ash` — L5):
 * Blocks normal walking, but burns away instantly when Ember Flame-Dashes (`Shift`) into it!
 */
export class AshBarrier extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y - 16, TEX.ashBarrier);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.ashBarriers.push(this);

    this.setDepth(DEPTH.platforms);
    staticBox(this, 26, 64, x, y + 16);
  }
}

/**
 * Molten Lava Pool (`lava.pool` — L5 lethal hazard + optional rising-lava section).
 */
export class LavaPool extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private readonly homeY: number;
  private readonly riseMaxPx: number;
  private readonly riseSpeed: number;
  private readonly triggerX?: number;
  private rising = false;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: { widthTiles?: number; heightTiles?: number; riseTiles?: number; riseSpeed?: number; triggerX?: number },
  ) {
    const w = (options.widthTiles ?? 6) * GAME.TILE_SIZE;
    const h = (options.heightTiles ?? 2) * GAME.TILE_SIZE;
    super(scene, x, y, w, h, 0xff4526, 0.9);
    this.homeY = y;
    this.riseMaxPx = (options.riseTiles ?? 0) * GAME.TILE_SIZE;
    this.riseSpeed = options.riseSpeed ?? 26;
    this.triggerX = options.triggerX != null ? options.triggerX * GAME.TILE_SIZE : undefined;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.hazards.add(this);
    scene.lavaPools.push(this);

    dressLiquid(this, LAVA, DEPTH.tiles - 1);
  }

  resetLava(): void {
    this.rising = false;
    this.y = this.homeY;
    this.body.updateFromGameObject();
  }

  tickLava(scene: GameScene, delta: number): void {
    if (this.riseMaxPx <= 0 || !scene.player) return;
    if (!this.rising && this.triggerX != null && scene.player.x >= this.triggerX) {
      this.rising = true;
    }
    if (this.rising && this.y > this.homeY - this.riseMaxPx) {
      this.y -= (this.riseSpeed * delta) / 1000;
      this.body.updateFromGameObject();
    }
  }
}
