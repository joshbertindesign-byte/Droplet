import { CAVE } from './cave';
import { OVERWORLD } from './overworld';
import { ELDER_QUEST } from './quests';
import type { WorldDef } from './types';

/**
 * The whole game world: which areas exist and where they sit in the map. To add a
 * dungeon, make an area (like cave.ts), place it here, and join it up with doors.
 */
export const WORLD: WorldDef = {
  id: 'droplet',
  areas: [
    { area: OVERWORLD, col: 0, row: 0 },
    { area: CAVE, col: 234, row: 0 },
  ],
  start: { area: 'overworld', x: OVERWORLD.start!.x, y: OVERWORLD.start!.y },
  quests: [ELDER_QUEST],
};
