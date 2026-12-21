// Things the simulation wants shown or felt but that don't change the game:
// numbers popping up, splashes, rings, screen shake, hit-stop. The renderer drains
// these each frame. A server would simply drop them (or forward them to clients).

export type SimEvent =
  | { t: 'leaf'; surface: number; impact: number }
  | { t: 'float'; x: number; y: number; text: string; color: number; size: number }
  | { t: 'splat'; x: number; y: number; color: number; n: number }
  | { t: 'ring'; x: number; y: number; r: number; color: number }
  | { t: 'puddle'; x: number; y: number }
  | { t: 'shake'; s: number }
  | { t: 'hitstop'; s: number }
  | { t: 'swoosh'; id: number }
  /** A monster was defeated (its model plays a Defeat clip after the entity is gone). */
  | { t: 'defeat'; id: number }
  /** A chest was opened (its model plays Open after the entity is gone). */
  | { t: 'opened'; id: number }
  /** Ask the player's client to open a menu (e.g. the bank). */
  | { t: 'menu'; menu: string; player: number }
  /** Something said to one player (an NPC talking): shown in a dialog box while they stay nearby. */
  | { t: 'say'; player: number; who: string; text: string; x: number; y: number }
  /** A player went through a door (their screen fades). */
  | { t: 'travel'; player: number }
  /** A burrow was sealed (game systems such as altar tokens listen for this). */
  | { t: 'sealed'; x: number; y: number; rare: boolean; region: string };
