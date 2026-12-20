import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import type { Feature } from './registry';
import { zoneAt } from './towns';

/**
 * Adventurer level: how much you've explored, fought and quested. It gives no
 * power by itself; it gates which gear you can wear and craft.
 *
 * The gate is built but not enforced yet: LEVELS.enforceGates is false, so gear
 * above your level can still be worn and crafted, and screens just show the level
 * it needs. Turn it on and every check (wear, craft) starts refusing.
 */
export const LEVELS = {
  enforceGates: false,
  /** XP from one level to the next. */
  xpToNext: (level: number) => 100 + 60 * (level - 1),
  xp: {
    /** Defeating a monster, by its toughness (1 = easiest). */
    kill: (t: number) => 4 + 4 * t,
    /** Defeating a boss or golem. */
    boss: (t: number) => 60 + 8 * t,
    /** A quest stage done (a stage's outcome can give its own amount). */
    quest: 80,
    /** Setting foot in a named place for the first time. */
    discover: 25,
  },
};

export const levelOf = (p: Entity): number => p.data.level ?? 1;

/** Can this player use something that needs `need`? `met` is the truth; `allowed` is whether the gate lets it through. */
export function levelGate(p: Entity, need: number): { met: boolean; allowed: boolean } {
  const met = levelOf(p) >= need;
  return { met, allowed: met || !LEVELS.enforceGates };
}

export function gainXp(w: World, p: Entity, n: number) {
  if (p.kind !== 'player' || n <= 0) return;
  const d = p.data;
  d.level ??= 1;
  d.xp = (d.xp ?? 0) + Math.round(n);
  while (d.xp >= LEVELS.xpToNext(d.level)) {
    d.xp -= LEVELS.xpToNext(d.level);
    d.level++;
    w.emit({ t: 'float', x: p.x, y: p.y - 150, text: `Adventurer level ${d.level}!`, color: COLORS.gold, size: 26 });
    w.emit({ t: 'ring', x: p.x, y: p.y - 30, r: 90, color: COLORS.gold });
  }
}

/** XP for everyone who hit something that was just defeated. */
function killXp(w: World, e: Entity) {
  if (e.kind === 'player' || !e.flags.hittable) return;
  const t = e.data.toughness ?? e.data.spec?.toughness ?? (e.flags.boss ? 5 : 1);
  const n = e.flags.boss ? LEVELS.xp.boss(t) : LEVELS.xp.kill(t);
  const ids = new Set<number>([...((e.data.hitBy as number[] | undefined) ?? []), ...Object.keys(e.data.hits ?? {}).map(Number)]);
  for (const id of ids) {
    const p = w.get(id);
    if (p) gainXp(w, p, n);
  }
}

/** First time in a named place: a little XP for exploring. */
function discoverySystem() {
  let t = 0;
  return (w: World, dt: number) => {
    t -= dt;
    if (t > 0) return;
    t = 0.5;
    for (const p of w.ents) {
      if (p.kind !== 'player' || p.data.dead > 0) continue;
      const z = zoneAt(w, p.x, p.y - 10);
      const seen: Record<string, boolean> = (p.data.seen ??= {});
      if (!z || seen[z.id]) continue;
      seen[z.id] = true;
      if (Object.keys(seen).length === 1) continue; // where you start doesn't count
      w.emit({ t: 'float', x: p.x, y: p.y - 170, text: `Discovered: ${z.name}`, color: 0x8fe9ff, size: 18 });
      gainXp(w, p, LEVELS.xp.discover);
    }
  };
}

export const levelsFeature: Feature = {
  name: 'adventurer level',
  onKill: [killXp],
  systems: [discoverySystem],
};
