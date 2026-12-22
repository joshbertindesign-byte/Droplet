import { createGame } from './index';
import { makeCrate } from './props';
import { makeZombie } from './zombie';

/** A repeatable throw lane with two jumpable dividers and tight side pockets. */
export function createPhysicsTest() {
  const game = createGame(42, {
    id: 'physics-test',
    name: 'Ricochet room',
    grid: [
      '#'.repeat(36),
      ...Array(12).fill('#..................................#'),
      ...Array(2).fill('#.......##................##.......#'),
      ...Array(3).fill('#'.repeat(36)),
    ].join('\n'),
    start: { x: 720, y: 600 },
    ledges: [
      { x: 80, y: 440, w: 240 },
      { x: 400, y: 360, w: 640 },
      { x: 1120, y: 440, w: 240 },
    ],
  });
  const { world, playerId } = game;
  const player = world.get(playerId)!;
  Object.assign(player.data, { heat: 100, heatT: 60 });

  // Keep the lineup still between shots. Leave the normal physics and mass intact.
  function target(x: number, y: number, big = false) {
    const z = makeZombie(world, x, y, big);
    z.spawn = 0;
    z.data.spd = 0;
    z.data.lungeCd = 1e9;
  }
  // Open right with a chain into the divider, or face left to throw a crate.
  target(770, 600);
  target(870, 600);
  target(970, 600);
  makeCrate(world, 665, 600);
  target(540, 600, true);
  target(450, 600);

  for (const side of [-1, 1]) {
    const x = (offset: number) => 720 + side * offset;
    makeCrate(world, x(460), 600);
    makeCrate(world, x(460), 560);
    target(x(550), 600);
    target(x(630), 600, true);
    target(x(490), 440);
    makeCrate(world, x(590), 440);
    target(x(160), 360);
  }
  return game;
}
