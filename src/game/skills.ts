import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import type { Feature } from './registry';

/**
 * Skill trees: three paths per class. Skills change how class abilities work,
 * never damage or stats. Any path can be used at the same time and every skill can
 * eventually be earned; the paths are meant to work better together.
 *
 * Each path has rows. A row opens once you've spent enough points in that path
 * (ROW_GATE per row), and some skills need one above them first. Ranks let a skill
 * be taken more than once.
 *
 * Everything here is a PLACEHOLDER except where `real` is set, until the real
 * skills are designed. Points are free for testing.
 */
export interface Skill {
  id: string;
  name: string;
  desc: string;
  ranks: number;
  row: number;
  col: number; // 0 or 1 within its row (single skills sit in the middle)
  requires?: string[];
  real?: boolean;
}
export interface SkillPath {
  id: string;
  name: string;
  skills: Skill[];
}

export const ROW_GATE = 2;
export const TEST_POINTS = 20;

function placeholderPath(cls: string, letter: string, real: Skill[] = []): SkillPath {
  const id = (n: string) => `${cls}.${letter}${n}`;
  const p = (n: string, row: number, col: number, ranks: number, requires?: string[]): Skill => ({
    id: id(n),
    name: `Skill ${letter}${n}`,
    desc: 'Placeholder. Will change how one of your class abilities works.',
    ranks,
    row,
    col,
    requires: requires?.map(id),
  });
  const skills = [p('1', 0, 0, 3), p('2', 0, 1, 1), p('3', 1, 0, 2, ['1']), p('4', 1, 1, 1, ['2']), p('5', 2, 0, 2, ['3']), p('6', 2, 1, 1, ['4']), p('7', 3, 0.5, 1, ['5', '6'])];
  // A real skill takes the place of the placeholder in the same spot.
  for (const r of real) {
    const i = skills.findIndex((s) => s.row === r.row && s.col === r.col);
    if (i >= 0) skills[i] = r;
  }
  return { id: `${cls}.${letter}`, name: `Path ${letter}`, skills };
}

export const SKILL_TREES: Record<string, SkillPath[]> = {
  lucha: ['A', 'B', 'C'].map((l) => placeholderPath('lucha', l)),
  pirate: [
    placeholderPath('pirate', 'A', [{ id: 'roll', name: 'Roll me down', desc: 'Stay on a rolling cannonball and ride it. Balls you ride hit harder.', ranks: 1, row: 0, col: 1, real: true }]),
    placeholderPath('pirate', 'B'),
    placeholderPath('pirate', 'C'),
  ],
  bee: ['A', 'B', 'C'].map((l) => placeholderPath('bee', l)),
};

export const ranks = (p: Entity): Record<string, number> => (p.data.skills ??= {});
export const rankOf = (p: Entity, id: string) => ranks(p)[id] ?? 0;
export const pointsSpent = (p: Entity) => Object.values(ranks(p)).reduce((a, b) => a + b, 0);
export const pointsLeft = (p: Entity) => (p.data.skillPoints ?? TEST_POINTS) - pointsSpent(p);

export function findSkill(id: string): { path: SkillPath; skill: Skill } | undefined {
  for (const paths of Object.values(SKILL_TREES))
    for (const path of paths) {
      const skill = path.skills.find((s) => s.id === id);
      if (skill) return { path, skill };
    }
  return undefined;
}

/** Points spent in the rows of a path above (before) a given row. */
const spentBelow = (r: Record<string, number>, path: SkillPath, row: number) => path.skills.filter((s) => s.row < row).reduce((a, s) => a + (r[s.id] ?? 0), 0);

export type SkillState = 'maxed' | 'learned' | 'available' | 'locked';

/** Can this skill take another rank right now? */
export function skillState(p: Entity, id: string): SkillState {
  const f = findSkill(id);
  if (!f) return 'locked';
  const { path, skill } = f;
  const r = rankOf(p, id);
  if (r >= skill.ranks) return 'maxed';
  const open = spentBelow(ranks(p), path, skill.row) >= skill.row * ROW_GATE && (skill.requires ?? []).every((q) => rankOf(p, q) > 0) && pointsLeft(p) > 0;
  if (open) return 'available';
  return r > 0 ? 'learned' : 'locked';
}

/** Could this rank be taken back without leaving a learned skill stranded? */
function canForget(p: Entity, id: string): boolean {
  const f = findSkill(id);
  if (!f || rankOf(p, id) <= 0) return false;
  const { path } = f;
  const after = { ...ranks(p), [id]: rankOf(p, id) - 1 };
  // Every skill still learned must keep its row gate and its prerequisites.
  return path.skills.every((s) => !after[s.id] || (spentBelow(after, path, s.row) >= s.row * ROW_GATE && (s.requires ?? []).every((q) => (after[q] ?? 0) > 0)));
}

/** Commands from the skill screen ("learn:<id>", "forget:<id>"). Runs inside the simulation, so it works the same online. */
export function runSkillCommand(w: World, p: Entity, cmd: string) {
  const [verb, id] = cmd.split(':');
  const f = findSkill(id);
  if (!f) return;
  const say = (text: string, color = COLORS.grey) => w.emit({ t: 'float', x: p.x, y: p.y - 100, text, color, size: 15 });
  if (verb === 'learn') {
    if (skillState(p, id) !== 'available') return;
    ranks(p)[id] = rankOf(p, id) + 1;
    say(`${f.skill.name} ${rankOf(p, id)}/${f.skill.ranks}`, COLORS.gold);
  } else if (verb === 'forget') {
    if (!canForget(p, id)) return;
    const r = rankOf(p, id) - 1;
    if (r > 0) ranks(p)[id] = r;
    else delete ranks(p)[id];
    say(`${f.skill.name} ${r}/${f.skill.ranks}`);
  }
}

export const skillsFeature: Feature = {
  name: 'skills',
  commands: {
    learn: (w, p, [id]) => runSkillCommand(w, p, `learn:${id}`),
    forget: (w, p, [id]) => runSkillCommand(w, p, `forget:${id}`),
  },
};
