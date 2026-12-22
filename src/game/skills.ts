import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { levelOf } from './levels';
import { COLORS } from './combat';
import type { Feature } from './registry';

export interface Skill {
  id: string;
  name: string;
  desc: string;
  ranks: number;
  row: number;
  col: number; // 0 or 1 within its row (single skills sit in the middle)
  real?: boolean;
}
export interface SkillPath {
  id: string;
  name: string;
  skills: Skill[];
}

export const SKILL_TREES: Record<string, [SkillPath, SkillPath]> = {
  lucha: [
    {
      id: 'lucha.grappler',
      name: 'Grappler',
      skills: [
        {
          id: 'dashgrab', name: 'Dash Grab', ranks: 1, row: 0, col: 0, real: true,
          desc: 'Dash empty-handed to automatically scoop up the first enemy in reach ahead of you. Heavy enemies still need a stun or 40 heat.',
        },
        {
          id: 'pogo', name: 'Pogo Pile Drive', ranks: 1, row: 0, col: 1, real: true,
          desc: 'After a ↓ + grab slam, bounce back up with any surviving enemies. Slam again in midair for a second impact. One bounce per grab.',
        },
        {
          id: 'unlimited', name: 'Unlimited Slam', ranks: 1, row: 1, col: 0, real: true,
          desc: 'Above 50 heat, grab on solid ground with no target to pull up a rock. Throw or slam it for half damage before it crumbles in 2 seconds.',
        },
        {
          id: 'fuego', name: 'En Fuego', ranks: 1, row: 1, col: 1, real: true,
          desc: 'Use your signature slam at 75 heat or higher to unleash a ring of fire. Enemies caught in the impact burn for 3 seconds.',
        },
        {
          id: 'ringout', name: 'Ring Out', ranks: 1, row: 2, col: 0, real: true,
          desc: 'Hold throw to draw the ring ropes closer. Release to throw. The ropes stretch, then snap the enemy back toward you for 20% of its max health.',
        },
        {
          id: 'double', name: 'Double Trouble', ranks: 1, row: 2, col: 1, real: true,
          desc: 'Carrying one enemy? Hold grab facing another to lift both, or catch your falling upward toss. Release to keep both. With Ring Out, keep holding to aim the ropes. ↑ tosses one, ↓ slams both.',
        },
      ],
    },
    {
      id: 'lucha.showstopper',
      name: 'Showstopper',
      skills: [
        { id: 'caliente', name: 'Caliente', desc: 'Reach 100 heat and stay at full heat for four seconds before cooling off.', ranks: 1, row: 0, col: 0, real: true },
        { id: 'whirlwind', name: 'Whirlwind Tackle', desc: 'Reach twice as far to grab monsters and objects, including during a dash.', ranks: 1, row: 0, col: 1, real: true },
        { id: 'shadowbox', name: 'Shadow Box', desc: 'One in four monster throws sends a shadow copy along the same path a moment later.', ranks: 1, row: 1, col: 0, real: true },
        { id: 'bigstar', name: 'Big Star', desc: 'Above 50 heat, grow 12% larger and deal 12% more damage with wrestling moves.', ranks: 1, row: 1, col: 1, real: true },
        { id: 'heel', name: 'Turn Heel', desc: 'A monster you hold takes the entire hit for you. Keep your grip if it survives.', ranks: 1, row: 2, col: 0, real: true },
        { id: 'starpower', name: 'Star Power', desc: 'Slam a monster or land a throw to scatter ten stars. Each star deals 1 damage to the first enemy or breakable it hits.', ranks: 1, row: 2, col: 1, real: true },
      ],
    },
  ],
  pirate: [
    {
      id: 'pirate.gunner',
      name: 'Gunner',
      skills: [
        { id: 'hotshot', name: 'Hot-Shot', desc: 'Some of your cannonballs come out red hot and hit harder. Grape shot is never red hot.', ranks: 1, row: 0, col: 0, real: true },
        { id: 'deck', name: 'Deck Storage', desc: 'One more cannonball on the field at once.', ranks: 1, row: 0, col: 1, real: true },
        { id: 'grape', name: 'Grape Shot', desc: 'A quick tap fires the small cannonball as usual, plus a fan of grape pellets around it that hit far weaker. Longer charges fire balls as usual.', ranks: 1, row: 1, col: 0, real: true },
        { id: 'through', name: 'Through the Deck', desc: 'In the air, ↓ + fire shoots straight down through platforms, and the kick launches you upward like a jump (once until you land). On the ground ↓ is still the low shot.', ranks: 1, row: 1, col: 1, real: true },
        { id: 'shadow', name: 'Shadow Shell', desc: 'A shadow ball trails behind every cannonball: weaker hits, less knock-back. Grape shot gets no shadows.', ranks: 1, row: 2, col: 0, real: true },
        { id: 'crack', name: 'Crack-Shot', desc: 'The cannon reloads much faster.', ranks: 1, row: 2, col: 1, real: true },
      ],
    },
    {
      id: 'pirate.cannoneer',
      name: 'Cannoneer',
      skills: [
        { id: 'roll', name: 'Roll Down', desc: 'Stay on a rolling cannonball and ride it. A ball you ride hits harder.', ranks: 1, row: 0, col: 0, real: true },
        { id: 'sealegs', name: 'Sea Legs', desc: 'Ride a rolling cannonball and hold ←/→ to steer it. Jumping off gives it a last kick in that direction.', ranks: 1, row: 0, col: 1, real: true },
        { id: 'wrought', name: 'Wrought Iron', desc: 'Your cannonballs last longer on the field.', ranks: 1, row: 1, col: 0, real: true },
        { id: 'call', name: 'Call of Iron', desc: 'Hold ↑: your rolling cannonballs roll back toward you, bowling over what they meet.', ranks: 1, row: 1, col: 1, real: true },
        { id: 'belly', name: 'Iron Belly', desc: 'Run into a cannonball and it bounces off in the direction you hit it.', ranks: 1, row: 2, col: 0, real: true },
        { id: 'spikes', name: "Davy Jones' Spikes", desc: 'Your cannonballs grow iron spikes: monsters a rolling ball hits get stuck on its front and plough into everything else, until it slows and they drop off. Big ones are still knocked away. Bigger balls carry more.', ranks: 1, row: 2, col: 1, real: true },
      ],
    },
  ],
  bee: [
    {
      id: 'bee.worker', name: 'Worker Bee',
      skills: [
        { id: 'beelift', name: 'Bee Lift', ranks: 1, row: 0, col: 0, real: true,
          desc: 'Carry a bee to jump 50% higher and glide on the way down. Release it to drop.' },
        { id: 'queen', name: 'Protect the Queen', ranks: 1, row: 0, col: 1, real: true,
          desc: 'A posted bee within 140 pixels intercepts a monster hit, takes its damage and returns to its post.' },
        { id: 'honeynet', name: 'Honey Net', ranks: 1, row: 1, col: 0, real: true,
          desc: 'Two bees patrolling one platform stretch a honey net. Monsters on its entire length move at half speed.' },
        { id: 'growinghive', name: 'Growing the Hive', ranks: 1, row: 1, col: 1, real: true,
          desc: 'Deploy a fourth bee. It has its own health and recovery time.' },
        { id: 'mobilehive', name: 'Mobile Hive', ranks: 1, row: 2, col: 0, real: true,
          desc: 'Inside the original ring, S moves the hive to you. Down + S recalls bees. S beside the hive packs it up.' },
        { id: 'vigilant', name: 'Vigilant Bees', ranks: 1, row: 2, col: 1, real: true,
          desc: 'Extend the reach of your hive ring by 35% in every direction.' },
      ],
    },
    {
      id: 'bee.soldier', name: 'Soldier Bee',
      skills: [
        { id: 'venom', name: 'Bee Venom', ranks: 1, row: 0, col: 0, real: true,
          desc: 'Stings poison monsters for 3 seconds. Another sting refreshes the duration.' },
        { id: 'divebomb', name: 'Dive Bomb', ranks: 1, row: 0, col: 1, real: true,
          desc: 'A swooping bee releases a shockwave where it lands, hitting nearby monsters and lifting them into the air.' },
        { id: 'jelly', name: 'Royal Jelly', ranks: 1, row: 1, col: 0, real: true,
          desc: 'Once per deployment, a wounded bee heals 30 HP after 4 seconds without taking damage.' },
        { id: 'hiveswarm', name: 'Hive Swarm', ranks: 1, row: 1, col: 1, real: true,
          desc: 'The first monster hit by a thrown or swooping bee splits it into three. Two flankers sting along their paths and rejoin.' },
        { id: 'bumble', name: 'Bumble Strike', ranks: 1, row: 2, col: 0, real: true,
          desc: 'Bees you manually recall sting every monster they cross once on their flight back.' },
        { id: 'forthehive', name: 'For the Hive!', ranks: 1, row: 2, col: 1, real: true,
          desc: 'A downed bee delivers a final sting to the nearest monster within 100 pixels for 35% of its max health before recovering.' },
      ],
    },
  ],
};

export const ranks = (p: Entity): Record<string, number> => (p.data.skills ??= {});
export const rankOf = (p: Entity, id: string) => ranks(p)[id] ?? 0;
export const pointsSpent = (p: Entity) => Object.values(ranks(p)).reduce((a, b) => a + b, 0);
export const pointsLeft = (p: Entity) => Math.max(0, levelOf(p) - pointsSpent(p));

export function findSkill(id: string): { path: SkillPath; skill: Skill } | undefined {
  for (const paths of Object.values(SKILL_TREES))
    for (const path of paths) {
      const skill = path.skills.find((s) => s.id === id);
      if (skill) return { path, skill };
    }
  return undefined;
}

/** Either skill in the previous tier opens both choices in this one. */
function tierOpen(path: SkillPath, row: number, learned: Record<string, number>): boolean {
  return row === 0 || path.skills.some(s => s.row === row - 1 && learned[s.id] > 0);
}

export type SkillState = 'maxed' | 'learned' | 'available' | 'locked';

/** Can this skill take another rank right now? */
export function skillState(p: Entity, id: string): SkillState {
  const f = findSkill(id);
  if (!f || !f.skill.real || !SKILL_TREES[p.data.cls]?.includes(f.path)) return 'locked';
  const { path, skill } = f;
  const r = rankOf(p, id);
  if (r >= skill.ranks) return 'maxed';
  const open = tierOpen(path, skill.row, ranks(p)) && pointsLeft(p) > 0;
  if (open) return 'available';
  return r > 0 ? 'learned' : 'locked';
}

/** Could this rank be taken back without leaving a learned skill stranded? */
export function canForget(p: Entity, id: string): boolean {
  const f = findSkill(id);
  if (!f || rankOf(p, id) <= 0) return false;
  const { path } = f;
  const after = { ...ranks(p), [id]: rankOf(p, id) - 1 };
  return path.skills.every(s => !after[s.id] || tierOpen(path, s.row, after));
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
