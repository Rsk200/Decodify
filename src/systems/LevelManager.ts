import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { createEntity } from '@/core/Registry';
import { TERRAIN } from '@/art/manifest';
import { biomeForTheme } from '@/core/textures';
import { kindForChar, levelHeight, levelWidth } from '@/data/legend';
import type { Goal } from '@/entities/Goal';
import { Spikes } from '@/entities/Spikes';
import { Spring } from '@/entities/Spring';
import { save } from '@/systems/SaveManager';
import type { LevelDef, TileKind } from '@/types';
import { tileCenter } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Turns a level definition into a playable world with biome-matched tile textures,
 * merged contiguous physics bodies, and registry-spawned objects.
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;

  goal?: Goal;
  checkpointIndexCounter = 0;

  private solidGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
  }

  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.solidGrid.has(`${col},${row}`);
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    const terrain = `${biomeForTheme(this.def.theme)}-terrain`;
    const cbOutline = save.settings.colorBlindOutlines;

    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'solid': {
            this.solidGrid.add(`${x},${y}`);
            this.paintSolid(terrain, x, y, px, py);
            break;
          }
          case 'oneway':
            {
              const left = this.kindAt(x - 1, y) === 'oneway';
              const right = this.kindAt(x + 1, y) === 'oneway';
              this.scene.add
                .image(px, y * this.tileSize - TERRAIN.plank.line, terrain, left && right ? 'p1' : left ? 'p2' : 'p0')
                .setOrigin(0.5, 0)
                .setDepth(DEPTH.oneway);
            }
            break;
          case 'spike': {
            const spike = new Spikes(this.scene, px, py);
            if (cbOutline) {
              this.scene.add
                .rectangle(px, py + 7, 28, 16, 0x000000, 0)
                .setStrokeStyle(2, 0xffd36b, 0.95)
                .setDepth(DEPTH.hazards + 1);
            }
            this.spawned.push(spike);
            break;
          }
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
        }
      }
    }
  }

  /** Rock body from the seamless macro texture, plus trims wherever the tile meets air. */
  private paintSolid(terrain: string, x: number, y: number, px: number, py: number): void {
    const size = this.tileSize;
    const air = (ax: number, ay: number): boolean =>
      ax >= 0 && ax < this.widthTiles && ay >= 0 && ay < this.heightTiles && this.kindAt(ax, ay) !== 'solid';
    const add = (ox: number, oy: number, frame: string): Phaser.GameObjects.Image =>
      this.scene.add.image(ox, oy, terrain, frame).setDepth(DEPTH.tiles);

    const body = add(px, py, `b${x % 8},${y % 8}`);
    // Rock far from any surface sinks into shadow so the walkable line reads first.
    let depth = 0;
    while (depth < 3 && !air(x, y - 1 - depth) && !air(x - 1 - depth, y) && !air(x + 1 + depth, y)) depth += 1;
    if (depth > 0) body.setTint([0xffffff, 0xc4c0d0, 0x8d88a2, 0x5f5a76][depth]);

    if (air(x - 1, y)) add(x * size, py, `s${y % 8}`).setOrigin(0, 0.5);
    if (air(x + 1, y)) add((x + 1) * size, py, `s${y % 8}`).setOrigin(1, 0.5).setFlipX(true);
    if (air(x, y + 1)) add(px, (y + 1) * size - 12, `u${x % 8}`).setOrigin(0.5, 0);
    if (air(x, y - 1) || y === 0) {
      add(px, y * size - TERRAIN.cap.line, `c${x % 8}`).setOrigin(0.5, 0).setDepth(DEPTH.tiles + 0.5);
    }
  }

  private buildBodies(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      this.buildRunsInRow(y, 'solid', false);
      this.buildRunsInRow(y, 'oneway', true);
    }
  }

  private buildRunsInRow(y: number, kind: TileKind, oneWay: boolean): void {
    let runStart = -1;

    const close = (endExclusive: number) => {
      if (runStart < 0) return;
      const count = endExclusive - runStart;
      const width = count * this.tileSize;
      const cx = runStart * this.tileSize + width / 2;
      const cy = y * this.tileSize + this.tileSize / 2;

      const rect = this.scene.add.rectangle(cx, cy, width, this.tileSize, 0x000000, 0);
      this.scene.physics.add.existing(rect, true);
      const body = rect.body as Phaser.Physics.Arcade.StaticBody;
      if (oneWay) {
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.oneways.add(rect);
      } else {
        this.solids.add(rect);
      }
      runStart = -1;
    };

    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === kind;
      if (matches && runStart < 0) runStart = x;
      if (!matches) close(x);
    }
  }

  private spawnObjects(): void {
    for (const spec of this.def.objects ?? []) {
      const world = {
        ...spec,
        tileX: spec.x,
        tileY: spec.y,
        x: tileCenter(spec.x, this.tileSize),
        y: tileCenter(spec.y, this.tileSize),
      };

      const object = createEntity(this.scene, world);
      if (!object) continue;
      this.spawned.push(object);

      if (spec.type === 'goal') this.goal = object as Goal;
    }
  }
}
