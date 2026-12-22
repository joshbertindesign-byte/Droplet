import { heatPause } from './showstopper';
import { createGame } from './index';
import { SKILL_TREES } from './skills';
import { makeZombie } from './zombie';

/** Standalone practice field. The normal adventure and starting skills stay untouched. */
export function createGrapplerTest(mode: 'showstopper' | 'grappler' | 'luchador' = 'grappler') {
  const game = createGame(42, {
    id: mode + '-test',
    name: mode[0].toUpperCase() + mode.slice(1) + ' practice',
    grid: [...Array(16).fill('.'.repeat(80)), ...Array(4).fill('#'.repeat(80))].join('\n'),
    start: { x: 1600, y: 640 },
    ledges: [
      { x: 1230, y: 560, w: 160 },
      { x: 1050, y: 480, w: 160 },
      { x: 830, y: 400, w: 200 },
      { x: 1930, y: 560, w: 160 },
      { x: 2110, y: 480, w: 160 },
    ],
  });
  const { world, playerId } = game;
  const p = world.get(playerId)!;
  for (const path of SKILL_TREES.lucha) {
    if (mode === 'luchador' || path.id === 'lucha.' + mode) {
      for (const skill of path.skills) p.data.skills[skill.id] = 1;
    }
  }
  p.data.level = Object.keys(p.data.skills).length;
  p.data.heat = 100;
  p.data.heatT = mode === 'grappler' ? 60 : heatPause(p);

  // Targets wait in place until hit. The pair ahead is within reach of both
  // hands. The highest ledge has an unobstructed throw to the left.
  for (const [x, y] of [[1650, 640], [1672, 640], [1800, 640], [1900, 640], [1200, 640], ...(mode === 'grappler' ? [] : [[1468, 640], [1070, 640]]), [900, 400], [2180, 480]]) {
    const z = makeZombie(world, x, y, x === 1900);
    z.spawn = 0;
    z.data.spd = 0;
    z.data.lungeCd = 1e9;
  }
  return game;
}
