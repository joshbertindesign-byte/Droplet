import { TileMap } from '../sim/tiles';
import { World } from '../sim/world';
import { collisions } from './combat';
import { TEST_FIELD } from './level';
import { luchador } from './luchador';
import { ballBehavior, canStandOn, pirate } from './pirate';
import { beeBehavior, beekeeper, hiveBehavior } from './beekeeper';
import { CLASSES, makePlayer, playerBehavior } from './player';
import { makeCrate } from './props';
import { makeZombie, zombieBehavior, zombieSpawner } from './zombie';

CLASSES.lucha = luchador;
CLASSES.pirate = pirate;
CLASSES.bee = beekeeper;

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
  world.addSystem(collisions);
  world.addSystem(zombieSpawner(7));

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
  }
  if (!playerId) playerId = makePlayer(world, 80, 0).id;
  return { world, playerId };
}
