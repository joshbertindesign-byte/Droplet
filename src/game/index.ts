import { TileMap } from '../sim/tiles';
import { World } from '../sim/world';
import { collisions, ON_DESTROY } from './combat';
import { TEST_FIELD, TEST_REGIONS } from './level';
import { addRegion, burrowBehavior, ON_SEAL, pickupBehavior, regionSystem, sackBehavior } from './regions';
import { barrelBehavior, barrelBroken, barrelSystem, chestBehavior, itemBehavior, keyBehavior } from './loot';
import { altarBehavior, batBehavior, bossBehavior, bossDefeated, makeAltar, maybeDropToken, rockBehavior } from './altar';
import { luchador } from './luchador';
import { ballBehavior, canStandOn, pirate } from './pirate';
import { beeBehavior, beekeeper, hiveBehavior } from './beekeeper';
import { CLASSES, makePlayer, playerBehavior } from './player';
import { makeCrate } from './props';
import { makeZombie, zombieBehavior } from './zombie';

CLASSES.lucha = luchador;
CLASSES.pirate = pirate;
CLASSES.bee = beekeeper;
ON_DESTROY.barrel = barrelBroken;
ON_DESTROY.boss = bossDefeated;
ON_SEAL.push(maybeDropToken);

export interface Game {
  world: World;
  playerId: number;
}

/** Builds a world from a level grid, with the game's rules plugged in. */
export function createGame(seed = 1, grid = TEST_FIELD): Game {
  const world = new World(new TileMap(grid), seed);
  world.setBehavior('player', playerBehavior);
  world.setBehavior('zombie', zombieBehavior);
  world.setBehavior('ball', ballBehavior);
  world.setBehavior('hive', hiveBehavior);
  world.setBehavior('bee', beeBehavior);
  world.standRule = canStandOn;
  world.setBehavior('burrow', burrowBehavior);
  world.setBehavior('sack', sackBehavior);
  world.setBehavior('pickup', pickupBehavior);
  world.setBehavior('chest', chestBehavior);
  world.setBehavior('item', itemBehavior);
  world.setBehavior('barrel', barrelBehavior);
  world.setBehavior('key', keyBehavior);
  world.setBehavior('token', chestBehavior);
  world.setBehavior('altar', altarBehavior);
  world.setBehavior('boss', bossBehavior);
  world.setBehavior('bat', batBehavior);
  world.setBehavior('rock', rockBehavior);
  world.addSystem(collisions);
  world.addSystem(regionSystem);
  world.addSystem(barrelSystem());
  for (const r of TEST_REGIONS(world.map.width, world.map.height)) addRegion(world, r);

  let playerId = 0;
  for (const m of world.map.markers) {
    if (m.ch === 'P') {
      const p = makePlayer(world, m.x, m.y);
      p.onGround = true;
      playerId = p.id;
    } else if (m.ch === 'z') {
      const z = makeZombie(world, m.x, m.y, false);
      z.spawn = 0;
    } else if (m.ch === 'c') makeCrate(world, m.x, m.y);
    else if (m.ch === 'A') makeAltar(world, m.x, m.y);
  }
  if (!playerId) playerId = makePlayer(world, 80, 0).id;
  return { world, playerId };
}
