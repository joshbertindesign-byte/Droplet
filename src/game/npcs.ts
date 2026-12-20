import { sign } from '../sim/math';
import { GRAVITY } from '../sim/physics';
import type { Feature } from './registry';
import { zones } from './towns';

/**
 * Other adventurers: droplets who hang around a town, wander, hop about and chat.
 * Stand-ins for real players until the game goes online. Placed from level data as
 * { kind: 'npc', name, cls, zone, x, y }.
 */
export const TOWN_CHAT = [
  'anyone up for Stone Hollow?',
  'the golem is back up in the Hollow',
  'nice bees!',
  'lfg Windy Peaks',
  'just got a new hat',
  'pirates, stop blowing up the fountain',
  'the quarry golem is huge',
  'selling honey, cheap',
  'heat went cold, brb',
  'first time here? try the Meadow',
];
export const NPC_TINTS = ['teal', 'pink', 'green', 'purple', 'orange'];

export const npcFeature: Feature = {
  name: 'npcs',
  spawners: {
    npc: (w, s) =>
      w.add('npc', s.x, s.y, {
        flags: { noPush: true },
        data: { name: s.name, cls: s.cls, zone: s.zone, tint: s.tint ?? w.rng.pick(NPC_TINTS), goal: null, wait: w.rng.range(0, 3), say: '', sayT: w.rng.range(0, 4), chat: s.chat ?? TOWN_CHAT },
      }),
  },
  behaviors: {
    npc: {
      update(w, n, dt) {
        const d = n.data;
        const z = zones(w).find((q) => q.id === d.zone);
        d.sayT = Math.max(0, d.sayT - dt);
        if (z) {
          if (d.wait > 0) d.wait -= dt;
          else if (d.goal === null || Math.abs(d.goal - n.x) < 12) {
            d.goal = w.rng.range(z.x0 + 40, z.x1 - 40);
            d.wait = w.rng.range(0.5, 4);
          }
          const dir = d.wait > 0 || d.goal === null ? 0 : Math.abs(d.goal - n.x) > 12 ? sign(d.goal - n.x) : 0;
          n.vx += (dir * 150 - n.vx) * Math.min(1, dt * (n.onGround ? 14 : 6));
          if (dir) n.face = dir as 1 | -1;
          // Hop over things in the way, and now and then just because.
          if (n.onGround && dir && (n.wallHit > 0 || w.rng.chance(dt * 0.25))) {
            n.vy = -Math.sqrt(2 * GRAVITY * 125);
            n.onGround = false;
          }
          if (n.x < z.x0 + 20 || n.x > z.x1 - 20) d.goal = (z.x0 + z.x1) / 2;
        }
        w.move(n);
        if (d.sayT <= 0 && w.rng.chance(dt * 0.1)) {
          d.say = w.rng.pick(d.chat as string[]);
          d.sayT = 3.4;
        }
      },
    },
  },
};
