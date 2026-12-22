import { altarBehavior, altarPrompt, altarUse, batBehavior, bossBehavior, bossDefeated, makeAltar, makeBat, maybeDropToken, rockBehavior, summonMatriarch } from './altar';
import { beeBehavior, beekeeper, hiveBehavior, packHive } from './beekeeper';
import { collisions } from './combat';
import { barrelBehavior, barrelBroken, barrelSystem, chestBehavior, dropChestOnKill, itemBehavior, keyBehavior, makeChest } from './loot';
import { powerStar, shadowThrow } from './showstopper';
import { luchador } from './luchador';
import { ballBehavior, pirate } from './pirate';
import { dropHeld, playerBehavior } from './player';
import { arenaCrates, placeCrate } from './props';
import { burrowBehavior, pickupBehavior, regionSystem, sackBehavior } from './regions';
import { register, type Feature, type RegionInfo } from './registry';
import { makeZombie, zombieBehavior } from './zombie';
import { bankFeature } from './bank';
import { townsFeature } from './towns';
import { decorFeature } from './decor';
import { npcFeature } from './npcs';
import { spikesFeature } from './spikes';
import { skillsFeature } from './skills';
import { roomsFeature } from './rooms';
import { questsFeature } from './quests';
import { bruteFeature } from './brute';
import { shieldFeature } from './shield';
import { golemFeature } from './golem';
import { gearFeature } from './gear';
import { levelsFeature } from './levels';
import { craftingFeature } from './crafting';

/**
 * Every part of the game, as a list. To add something new (a class, a monster,
 * an object, a system), write a Feature in its own file and add it here.
 * Order matters only for classes: the switch key cycles them in this order.
 */

const num = (v: unknown, d = 0) => (typeof v === 'number' ? v : d);

export const core: Feature = {
  name: 'core',
  behaviors: { player: playerBehavior },
  systems: [arenaCrates, () => collisions],
};

export const classes: Feature = {
  name: 'classes',
  classes: { lucha: luchador, pirate, bee: beekeeper },
  awake: ['slamRock', 'powerStar', 'shadowThrow'],
  behaviors: { powerStar, shadowThrow, ball: ballBehavior, hive: hiveBehavior, bee: beeBehavior },
  // Going through a door: let go of a grabbed monster, and pack the hive up.
  onTravel: [(w, p) => dropHeld(w, p, 0.4), (w, p) => w.get(p.data.hive) && packHive(w, p, 'hive packed up')],
};

/** Nearest roost to a spot, or a point above it if the region has none. */
const roostNear = (x: number, y: number, r?: RegionInfo) => (r?.roosts.length ? r.roosts.reduce((a, c) => (Math.abs(c.x - x) < Math.abs(a.x - x) ? c : a)) : { x, y: y - 220 });

export const monsters: Feature = {
  name: 'monsters',
  behaviors: { zombie: zombieBehavior, bat: batBehavior },
  monsters: {
    zombie: (w, x, y) => makeZombie(w, x, y, false),
    big: (w, x, y) => makeZombie(w, x, y, true),
    bat: (w, x, y, r) => {
      const roost = roostNear(x, y, r);
      const b = makeBat(w, roost.x, roost.y);
      Object.assign(b, { x, y: y - 24, px: x, py: y - 24 });
      b.data.state = 'rise';
      return b;
    },
    swift: (w, x, y, r) => {
      const roost = roostNear(x, y, r);
      const b = makeBat(w, roost.x, roost.y, 'swift');
      Object.assign(b, { x, y: y - 24, px: x, py: y - 24 });
      b.data.state = 'rise';
      return b;
    },
    brood: (w, x, y, r) => {
      const roost = roostNear(x, y, r);
      const b = makeBat(w, roost.x, roost.y, 'brood');
      Object.assign(b, { x, y: y - 24, px: x, py: y - 24 });
      b.data.state = 'rise';
      return b;
    },
  },
  // A brood bat splits into two bats when it dies.
  onKill: [
    (w, e) => {
      if (e.kind !== 'bat' || !e.data.brood) return;
      for (const dx of [-16, 16]) {
        const b = makeBat(w, e.data.roostX + dx, e.data.roostY, 'bat');
        Object.assign(b, { x: e.x + dx, y: e.y, px: e.x + dx, py: e.y });
        b.data.state = 'rise';
        b.data.region = e.data.region;
      }
    },
  ],
  spawners: {
    zombie: (w, s) => {
      const z = makeZombie(w, s.x, s.y, !!s.big);
      z.spawn = 0;
      return z;
    },
  },
  markers: { z: 'zombie' },
};

export const props: Feature = {
  name: 'props',
  spawners: { crate: (w, s) => placeCrate(w, s.x, s.y) },
  markers: { c: 'crate' },
};

export const burrows: Feature = {
  name: 'burrows',
  behaviors: { burrow: burrowBehavior, sack: sackBehavior, pickup: pickupBehavior },
  systems: [() => regionSystem],
};

export const loot: Feature = {
  // A chest dropped on a knock-out waits 5 minutes for you, wherever you are.
  awake: ['chest'],
  name: 'loot',
  behaviors: { chest: chestBehavior, item: itemBehavior, barrel: barrelBehavior, key: keyBehavior },
  systems: [barrelSystem],
  onDestroy: { barrel: barrelBroken },
  onKill: [dropChestOnKill],
  spawners: { chest: (w, s) => makeChest(w, s.x, s.y, num(s.tier), num(s.owner)) },
};

export const altar: Feature = {
  // The Matriarch goes back to her nest when everyone leaves.
  awake: ['boss'],
  name: 'altar',
  behaviors: { token: chestBehavior, altar: altarBehavior, boss: bossBehavior, rock: rockBehavior },
  onDestroy: { boss: bossDefeated },
  bosses: { matriarch: summonMatriarch },
  onSeal: [maybeDropToken],
  spawners: { altar: (w, s) => makeAltar(w, s.x, s.y, s.arena as { x0: number; x1: number } | undefined) },
  markers: { A: 'altar' },
  use: { priority: 50, act: (w, p) => altarUse(w, p), prompt: altarPrompt },
};

export const ALL_FEATURES: Feature[] = [core, classes, monsters, props, burrows, loot, altar, townsFeature, bankFeature, decorFeature, npcFeature, spikesFeature, skillsFeature, roomsFeature, questsFeature, bruteFeature, shieldFeature, golemFeature, gearFeature, levelsFeature, craftingFeature];
for (const f of ALL_FEATURES) register(f);
