import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import type { Feature } from './registry';

/**
 * Skill trees: two paths per class. Skills change how class abilities work. A
 * skill may raise a number when it comes from a physical change you can see (a
 * red-hot ball, a faster-loading cannon), since each is taken once, but a path
 * should never be a series of stat boosts. Any path can be used at the same time
 * and every skill can eventually be earned; skills within a path build on each
 * other, so specialising pays off. No skill takes away what already happens.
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
  /** Points that must be spent in a path's earlier rows per row (default ROW_GATE). 0 for a straight chain. */
  rowGate?: number;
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

export const SKILL_TREES: Record<string, [SkillPath, SkillPath]> = {
  lucha: [
    {
      id: 'lucha.grappler',
      name: 'Grappler',
      rowGate: 0,
      skills: [
        {
          id: 'dashgrab', name: 'Dash Grab', ranks: 1, row: 0, col: 0.5, real: true,
          desc: 'Dash empty-handed to automatically scoop up the first enemy in reach ahead of you. Heavy enemies still need a stun or 40 heat.',
        },
        {
          id: 'pogo', name: 'Pogo Pile Drive', ranks: 1, row: 1, col: 0.5, requires: ['dashgrab'], real: true,
          desc: 'After a ↓ + grab slam, bounce back up with any surviving enemies. Slam again in midair for a second impact. One bounce per grab.',
        },
        {
          id: 'unlimited', name: 'Unlimited Slam', ranks: 1, row: 2, col: 0.5, requires: ['pogo'], real: true,
          desc: 'Above 50 heat, grab on solid ground with no target to pull up a rock. Throw or slam it for half damage before it crumbles in 2 seconds.',
        },
        {
          id: 'fuego', name: 'En Fuego', ranks: 1, row: 3, col: 0.5, requires: ['unlimited'], real: true,
          desc: 'Use your signature slam at 75 heat or higher to unleash a ring of fire. Enemies caught in the impact burn for 3 seconds.',
        },
        {
          id: 'ringout', name: 'Ring Out', ranks: 1, row: 4, col: 0.5, requires: ['fuego'], real: true,
          desc: 'Hold throw to draw the ring ropes closer. Release to throw. The ropes stretch, then snap the enemy back toward you for 20% of its max health.',
        },
        {
          id: 'double', name: 'Double Trouble', ranks: 1, row: 5, col: 0.5, requires: ['ringout'], real: true,
          desc: 'Carrying one enemy? Hold grab facing another to lift both, or catch your falling upward toss. Release to keep both or keep holding to aim the ropes. ↑ tosses one, ↓ slams both.',
        },
      ],
    },
    {
      id: 'lucha.showstopper',
      name: 'Showstopper',
      rowGate: 0,
      skills: [
        { id: 'caliente', name: 'Caliente', desc: 'Reach 100 heat and stay at full heat for four seconds before cooling off.', ranks: 1, row: 0, col: 0.5, real: true },
        { id: 'whirlwind', name: 'Whirlwind Tackle', desc: 'Reach twice as far to grab monsters and objects, including during a dash.', ranks: 1, row: 1, col: 0.5, requires: ['caliente'], real: true },
        { id: 'shadowbox', name: 'Shadow Box', desc: 'One in four monster throws sends a shadow copy along the same path a moment later.', ranks: 1, row: 2, col: 0.5, requires: ['whirlwind'], real: true },
        { id: 'bigstar', name: 'Big Star', desc: 'Above 50 heat, grow 12% larger and deal 12% more damage with wrestling moves.', ranks: 1, row: 3, col: 0.5, requires: ['shadowbox'], real: true },
        { id: 'heel', name: 'Turn Heel', desc: 'A monster you hold takes the entire hit for you. Keep your grip if it survives.', ranks: 1, row: 4, col: 0.5, requires: ['bigstar'], real: true },
        { id: 'starpower', name: 'Star Power', desc: 'Slam a monster or land a throw to scatter ten stars. Each star deals 1 damage to the first enemy or breakable it hits.', ranks: 1, row: 5, col: 0.5, requires: ['heel'], real: true },
      ],
    },
  ],
  pirate: [
    {
      // Josh's design, 2026-12-20. A straight chain: each skill needs the one before.
      id: 'pirate.gunner',
      name: 'Gunner',
      rowGate: 0,
      skills: [
        { id: 'hotshot', name: 'Hot-Shot', desc: 'Some of your cannonballs come out red hot and hit harder. Grape shot is never red hot.', ranks: 1, row: 0, col: 0.5, real: true },
        { id: 'deck', name: 'Deck Storage', desc: 'One more cannonball on the field at once.', ranks: 1, row: 1, col: 0.5, requires: ['hotshot'], real: true },
        { id: 'grape', name: 'Grape Shot', desc: 'A quick tap fires the small cannonball as usual, plus a fan of grape pellets around it that hit far weaker. Longer charges fire balls as usual.', ranks: 1, row: 2, col: 0.5, requires: ['deck'], real: true },
        { id: 'through', name: 'Through the Deck', desc: 'In the air, ↓ + fire shoots straight down through platforms, and the kick launches you upward like a jump (once until you land). On the ground ↓ is still the low shot.', ranks: 1, row: 3, col: 0.5, requires: ['grape'], real: true },
        { id: 'shadow', name: 'Shadow Shell', desc: 'A shadow ball trails behind every cannonball: weaker hits, less knock-back. Grape shot gets no shadows.', ranks: 1, row: 4, col: 0.5, requires: ['through'], real: true },
        { id: 'crack', name: 'Crack-Shot', desc: 'The cannon reloads much faster.', ranks: 1, row: 5, col: 0.5, requires: ['shadow'], real: true },
      ],
    },
    {
      // Josh's design, 2026-12-20. A straight chain about riding and handling the balls.
      id: 'pirate.cannoneer',
      name: 'Cannoneer',
      rowGate: 0,
      skills: [
        { id: 'roll', name: 'Roll Down', desc: 'Stay on a rolling cannonball and ride it. A ball you ride hits harder.', ranks: 1, row: 0, col: 0.5, real: true },
        { id: 'sealegs', name: 'Sea Legs', desc: 'Hold ←/→ while riding to push the ball that way. Jumping off gives it a last kick in that direction.', ranks: 1, row: 1, col: 0.5, requires: ['roll'], real: true },
        { id: 'wrought', name: 'Wrought Iron', desc: 'Your cannonballs last longer on the field.', ranks: 1, row: 2, col: 0.5, requires: ['sealegs'], real: true },
        { id: 'call', name: 'Call of Iron', desc: 'Hold ↑: your rolling cannonballs roll back toward you, bowling over what they meet.', ranks: 1, row: 3, col: 0.5, requires: ['wrought'], real: true },
        { id: 'belly', name: 'Iron Belly', desc: 'Run into a cannonball and it bounces off in the direction you hit it.', ranks: 1, row: 4, col: 0.5, requires: ['call'], real: true },
        { id: 'spikes', name: "Davy Jones' Spikes", desc: 'Your cannonballs grow iron spikes: monsters a rolling ball hits get stuck on its front and plough into everything else, until it slows and they drop off. Big ones are still knocked away. Bigger balls carry more.', ranks: 1, row: 5, col: 0.5, requires: ['belly'], real: true },
      ],
    },
  ],
  bee: [placeholderPath('bee', 'A'), placeholderPath('bee', 'B')],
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
export const gateOf = (path: SkillPath) => path.rowGate ?? ROW_GATE;
const spentBelow = (r: Record<string, number>, path: SkillPath, row: number) => path.skills.filter((s) => s.row < row).reduce((a, s) => a + (r[s.id] ?? 0), 0);

export type SkillState = 'maxed' | 'learned' | 'available' | 'locked';

/** Can this skill take another rank right now? */
export function skillState(p: Entity, id: string): SkillState {
  const f = findSkill(id);
  if (!f) return 'locked';
  const { path, skill } = f;
  const r = rankOf(p, id);
  if (r >= skill.ranks) return 'maxed';
  const open = spentBelow(ranks(p), path, skill.row) >= skill.row * gateOf(path) && (skill.requires ?? []).every((q) => rankOf(p, q) > 0) && pointsLeft(p) > 0;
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
  return path.skills.every((s) => !after[s.id] || (spentBelow(after, path, s.row) >= s.row * gateOf(path) && (s.requires ?? []).every((q) => (after[q] ?? 0) > 0)));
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
