import { registerEntity } from '@/core/Registry';
import { UmbraBoss } from '@/entities/boss/UmbraBoss';
import { Coin } from '@/entities/Coin';
import { Sentinel } from '@/entities/enemies/Sentinel';
import { Walker } from '@/entities/enemies/Walker';
import { Wraith } from '@/entities/enemies/Wraith';
import { Goal } from '@/entities/Goal';
import {
  CheckpointShrine,
  CrystalDashShrine,
  GuardianPrison,
  HeartCrystal,
  SecretShard,
} from '@/entities/mechanics/PickupsAndCheckpoints';
import {
  AshBarrier,
  BlizzardGustZone,
  BrazierSwitch,
  CrumblingPlatform,
  CrystalBridge,
  CrystalDashNode,
  CurrentChannel,
  FakeIllusionWall,
  FallingStalactite,
  FirePotHazard,
  FloatingRaft,
  FreezableWaterfall,
  IceFloorStrip,
  LavaCrustStrip,
  LavaPool,
  ObsidianWall,
  RunicSaw,
  SluiceGate,
  SpitterEnemy,
  WaterValve,
  WaterVolume,
} from '@/entities/mechanics/PuzzleObjects';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import type { CharacterId } from '@/types';

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));
registerEntity('pickup.crystal', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));
registerEntity('enemy.spitter', (scene, spec) => new SpitterEnemy(scene, spec.x, spec.y));

registerEntity('enemy.wraith', (scene, spec) => new Wraith(scene, spec.x, spec.y, Number(spec.range ?? 250)));
registerEntity('enemy.sentinel', (scene, spec) => new Sentinel(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------- The Five Guardians: Pickups & Checkpoints */

registerEntity('pickup.heart', (scene, spec) => new HeartCrystal(scene, spec.x, spec.y));
registerEntity('pickup.secret', (scene, spec) => new SecretShard(scene, spec.x, spec.y));

registerEntity('checkpoint.shrine', (scene, spec) => {
  const idx = scene.level.checkpointIndexCounter++;
  const tx = Number(spec.tileX ?? 0);
  const ty = Number(spec.tileY ?? 0);
  return new CheckpointShrine(scene, spec.x, spec.y, idx, tx, ty);
});

registerEntity('crystal.shrine', (scene, spec) => new CrystalDashShrine(scene, spec.x, spec.y));

registerEntity('guardian.prison', (scene, spec) => {
  const guardian = (String(spec.guardian ?? 'aqua') as Exclude<CharacterId, 'arin'>);
  return new GuardianPrison(scene, spec.x, spec.y, {
    guardian,
    linkId: typeof spec.linkId === 'string' ? spec.linkId : undefined,
    seals: typeof spec.seals === 'number' ? spec.seals : 1,
  });
});

/* ------------------------------------- The Five Guardians: Element-Reactive Mechanics */

registerEntity('platform.crumbling', (scene, spec) => new CrumblingPlatform(scene, spec.x, spec.y));
registerEntity('stalactite.falling', (scene, spec) => new FallingStalactite(scene, spec.x, spec.y));

registerEntity(
  'crystal.node',
  (scene, spec) =>
    new CrystalDashNode(
      scene,
      spec.x,
      spec.y,
      typeof spec.linkId === 'string' ? spec.linkId : undefined,
    ),
);

registerEntity('crystal.bridge', (scene, spec) => {
  return new CrystalBridge(scene, spec.x, spec.y, {
    widthTiles: Number(spec.widthTiles ?? 3),
    linkId: String(spec.linkId ?? 'bridge-1'),
    startOpen: Boolean(spec.startOpen),
    color: typeof spec.color === 'number' ? spec.color : undefined,
  });
});

registerEntity('wall.fake', (scene, spec) => {
  return new FakeIllusionWall(
    scene,
    spec.x,
    spec.y,
    Number(spec.widthTiles ?? 2),
    Number(spec.heightTiles ?? 3),
  );
});

registerEntity('water.volume', (scene, spec) => {
  return new WaterVolume(scene, spec.x, spec.y, {
    widthTiles: Number(spec.widthTiles ?? 6),
    heightTiles: Number(spec.heightTiles ?? 4),
    raiseTiles: Number(spec.raiseTiles ?? 3),
    linkId: String(spec.linkId ?? 'water-default'),
    startHigh: Boolean(spec.startHigh),
  });
});

registerEntity('water.valve', (scene, spec) => {
  return new WaterValve(scene, spec.x, spec.y, String(spec.linkId ?? 'water-default'));
});

registerEntity('platform.floating', (scene, spec) => {
  return new FloatingRaft(scene, spec.x, spec.y, String(spec.linkId ?? 'water-default'));
});

registerEntity('gate.sluice', (scene, spec) => {
  return new SluiceGate(scene, spec.x, spec.y, {
    heightTiles: Number(spec.heightTiles ?? 3),
    linkId: String(spec.linkId ?? 'water-default'),
    startOpen: Boolean(spec.startOpen),
    accent: typeof spec.accent === 'number' ? spec.accent : undefined,
  });
});

registerEntity('hazard.firepot', (scene, spec) => {
  return new FirePotHazard(
    scene,
    spec.x,
    spec.y,
    typeof spec.linkId === 'string' ? spec.linkId : undefined,
  );
});

registerEntity('current.channel', (scene, spec) => {
  return new CurrentChannel(scene, spec.x, spec.y, {
    widthTiles: Number(spec.widthTiles ?? 4),
    heightTiles: Number(spec.heightTiles ?? 2),
    pushX: Number(spec.pushX ?? 110),
    pushY: Number(spec.pushY ?? 0),
    color: typeof spec.color === 'number' ? spec.color : undefined,
  });
});

registerEntity('floor.ice', (scene, spec) => {
  return new IceFloorStrip(scene, spec.x, spec.y, Number(spec.widthTiles ?? 5));
});

registerEntity('waterfall.freezable', (scene, spec) => {
  return new FreezableWaterfall(scene, spec.x, spec.y, Number(spec.heightTiles ?? 4));
});

registerEntity('hazard.saw', (scene, spec) => {
  return new RunicSaw(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 3),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 90),
  });
});

registerEntity('hazard.blizzard', (scene, spec) => {
  return new BlizzardGustZone(scene, spec.x, spec.y, {
    widthTiles: Number(spec.widthTiles ?? 6),
    heightTiles: Number(spec.heightTiles ?? 4),
    dir: Number(spec.dir ?? -1) < 0 ? -1 : 1,
  });
});

registerEntity('wall.obsidian', (scene, spec) => new ObsidianWall(scene, spec.x, spec.y, false));
registerEntity('wall.ice', (scene, spec) => new ObsidianWall(scene, spec.x, spec.y, true));

registerEntity('brazier.switch', (scene, spec) => {
  return new BrazierSwitch(scene, spec.x, spec.y, String(spec.linkId ?? 'brazier-1'));
});

registerEntity('lava.crust', (scene, spec) => {
  return new LavaCrustStrip(scene, spec.x, spec.y, Number(spec.widthTiles ?? 4));
});

registerEntity('barrier.ash', (scene, spec) => new AshBarrier(scene, spec.x, spec.y));

registerEntity('lava.pool', (scene, spec) => {
  return new LavaPool(scene, spec.x, spec.y, {
    widthTiles: Number(spec.widthTiles ?? 6),
    heightTiles: Number(spec.heightTiles ?? 2),
    riseTiles: Number(spec.riseTiles ?? 0),
    riseSpeed: Number(spec.riseSpeed ?? 26),
    triggerX: typeof spec.triggerX === 'number' ? spec.triggerX : undefined,
  });
});

registerEntity('boss.umbra', (scene, spec) => {
  return new UmbraBoss(scene, spec.x, spec.y, scene.bossPhase3CheckpointReached);
});
