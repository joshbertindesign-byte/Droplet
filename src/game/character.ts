import type { Game } from './index';
import { equipOf, wear } from './gear';
import { levelOf, LEVELS } from './levels';
import { makeChest, type Item } from './loot';
import { flags, roomAt } from './rooms';

export const CHARACTER_CLASSES = ['lucha', 'pirate', 'bee'] as const;
export type CharacterClass = typeof CHARACTER_CLASSES[number];

interface CharacterSave {
  version: 1;
  cls: CharacterClass;
  seed: number;
  level: number;
  xp: number;
  skills: Record<string, number>;
  checkpoint: { x: number; y: number };
  bag: Item[];
  worn: number[];
  ing: number[];
  keys: number[];
  bankKeys: number[];
  bankChests: number[];
  carriedChest: { tier: number; hp: number } | null;
  groundGear: { item: Item; x: number; y: number }[];
  seen: Record<string, boolean>;
  flags: Record<string, boolean>;
  quests: Record<string, { stage: number; n: number }>;
}

export const characterKey = (slot: number) => `droplet.character.${slot}`;

export function encodeCharacter({ world, playerId }: Game, seed: number): string {
  const p = world.get(playerId)!;
  const d = p.data;
  const bag: Item[] = d.bag;
  const carried = world.get(d.chest);
  const save: CharacterSave = {
    version: 1, cls: d.cls, seed, level: levelOf(p), xp: d.xp, skills: d.skills,
    checkpoint: { x: d.spawnX, y: d.spawnY }, bag,
    worn: Object.values(equipOf(p)).map(item => bag.indexOf(item)).filter(i => i >= 0),
    ing: d.ing, keys: d.keys, bankKeys: d.bankKeys, bankChests: d.bank?.chests ?? [],
    carriedChest: carried?.kind === 'chest' ? { tier: carried.data.tier, hp: carried.data.hp } : null,
    groundGear: world.ents.filter(e => e.kind === 'item' && !e.gone && e.data.owner === playerId)
      .map(e => ({ x: e.x, y: e.y, item: e.data.item })),
    seen: d.seen ?? {}, flags: flags(world), quests: d.quests ?? {},
  };
  return JSON.stringify(save);
}

const record = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const tier = (v: unknown) => count(v) && v < 3;
const point = (v: unknown) => record(v) && Number.isFinite(v.x) && Number.isFinite(v.y);
const table = (v: unknown, test: (value: unknown) => boolean) => record(v) && Object.values(v).every(test);
const counts = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(count);
const item = (v: unknown) => record(v) && ['equipment', 'attachment', 'hat'].includes(v.type)
  && typeof v.name === 'string' && typeof v.slot === 'string' && typeof v.cls === 'string'
  && count(v.level) && (v.rank === undefined || count(v.rank) && v.rank <= 5)
  && (v.boosts === undefined || table(v.boosts, Number.isFinite));

/** Unknown versions and damaged saves stay in their slot until the player chooses to erase them. */
export function decodeCharacter(raw: string): CharacterSave {
  const s = JSON.parse(raw);
  if (!record(s) || s.version !== 1 || !CHARACTER_CLASSES.includes(s.cls)
    || !count(s.seed) || !count(s.level) || s.level < 1 || !count(s.xp) || s.xp >= LEVELS.xpToNext(s.level)
    || !point(s.checkpoint) || !table(s.skills, count) || !Array.isArray(s.bag) || !s.bag.every(item)
    || !Array.isArray(s.worn) || !s.worn.every((i: unknown) => count(i) && i < s.bag.length)
    || !counts(s.ing) || !counts(s.bankKeys) || !Array.isArray(s.keys) || !s.keys.every(tier)
    || !Array.isArray(s.bankChests) || !s.bankChests.every(tier)
    || (s.carriedChest !== null && !(record(s.carriedChest) && tier(s.carriedChest.tier) && Number.isFinite(s.carriedChest.hp)))
    || !Array.isArray(s.groundGear) || !s.groundGear.every((v: unknown) => record(v) && point(v) && item(v.item))
    || !table(s.seen, v => typeof v === 'boolean') || !table(s.flags, v => typeof v === 'boolean')
    || !table(s.quests, v => record(v) && count(v.stage) && count(v.n))) throw new Error('Unreadable character save');
  return s as CharacterSave;
}

export function restoreCharacter({ world, playerId }: Game, save: CharacterSave) {
  const p = world.get(playerId)!;
  if (p.data.cls !== save.cls) throw new Error('Character class mismatch');
  const { level, xp, skills, bag, ing, keys, bankKeys, seen, quests, checkpoint } = save;
  Object.assign(p.data, { level, xp, skills, bag, ing, keys, bankKeys, seen, quests, equip: {}, bank: { chests: save.bankChests } });
  for (const index of save.worn) wear(p, bag[index]);
  if (roomAt(world, checkpoint.x, checkpoint.y - 10)) {
    p.data.spawnX = p.x = p.px = checkpoint.x;
    p.data.spawnY = p.y = p.py = checkpoint.y;
  }
  world.state.flags = save.flags;
  if (save.carriedChest) {
    const c = makeChest(world, p.x, p.y, save.carriedChest.tier, p.id);
    c.data.hp = save.carriedChest.hp;
    c.heldBy = p.id;
    p.data.chest = c.id;
  }
  for (const drop of save.groundGear) {
    world.add('item', drop.x, drop.y, { hw: 6, h: 12, bounce: 0.4, data: { owner: p.id, t: 0, item: drop.item } });
  }
}
