# Droplet

A side-view, cartoony, shared-world action game where every character is a droplet.
Every class uses the same physical movement and one action button; what you hold
while pressing it changes what it does.

## Play locally

You need [Node.js](https://nodejs.org) (LTS).

```sh
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

## Controls

| Keyboard | Gamepad | Does |
| --- | --- | --- |
| ← → | Left stick / D-pad | Move |
| ↑ or Space | A | Jump (↓ + jump drops through a ledge) |
| A | X | Main action (pirate: hold to charge, release to fire) |
| S | Y | Signature move |
| D or Shift | B | Dash |
| F | RB | Use: pick up / set down your chest; ↓+F opens it with a key |
| C | LB | Switch class (luchador / pirate / beekeeper) |
| K | Start | Skill trees (arrows move, A learn, S take back, K close) |
| ` (backtick) | Select / View | Toggle the debug overlay |
| F11 | | Browser full screen |

## How the code is laid out

```
src/
  sim/     The simulation. One physics engine every object lives in, stepped at a
           fixed 60 Hz. No drawing, no DOM, no Math.random: it can run in a browser,
           in tests, or later on a server for online play.
  game/    The rules: classes, monsters, combat, the level.
  render/  PixiJS drawing. Reads the simulation, never changes it.
  client/  Keyboard and gamepad, turned into one input record per tick.
  assets/  Art.
tests/     Headless tests of the simulation.
```

## Adding something to the field

Everything on the field is one kind of object (`src/sim/entity.ts`), and what it
can do comes from its flags, not its type:

| Flag | Means |
| --- | --- |
| `grabbable` | Can be picked up and thrown (the luchador grabs these) |
| `hittable` | Takes damage from blows, flying objects and blasts |
| `standable` | Others can stand on its top |
| `heavy` | Thrown slower, pushed less |

`src/game/props.ts` makes a crate with no code of its own: just flags. It can
already be grabbed, thrown, stood on, knocked around by blasts, and it hurts
monsters it flies into. New objects (bees, cannonballs, chests, shields) start
the same way and only add behaviour where they really differ.

Levels are text grids in `src/game/level.ts`: `#` ground, `=` ledge, `P` start,
`z` zombie, `c` crate. Keep every rise to at most 2 tiles (80 px): a jump
rises about 3 tiles, but only just, and less while carrying a chest. A test
(`src/game/levelcheck.ts`) fails if any spot can't be reached and left again.

## Burrows and regions

Monsters come out of burrows (`src/game/regions.ts`). Each region lists its
monster types; a burrow usually releases the weakest, a rare one the strongest.
Anything with the `plug` flag resting on a burrow (crate, big cannonball, still
bee, chest) fills its seal timer, and it seals once its monsters are gone. Its
monsters come back to shove the plug off. Throwing one of its monsters back in
also works. Shut every burrow in a region and it goes calm for 45 s; everyone who
helped gets a loot sack or a wooden, silver or gold chest, by how much they did.

## Classes

- **Luchador** (`src/game/luchador.ts`): grab anything grabbable and throw it into
  other things. ↑+A tosses up, ↓+A slams, S is the signature slam (50 heat).
- **Pirate** (`src/game/pirate.ts`): hold A to charge the cannon, release to fire.
  Hold ↑ for a high lob or ↓ for a low skim as you release. Balls bounce, roll and
  bowl monsters over; a slow ball is a wall and anyone can stand on it. Riding a
  rolling ball needs the `roll` skill (given to everyone for now, until skill trees exist).
- **Beekeeper** (`src/game/beekeeper.ts`): A places the hive, which claims a ring of
  ground. A at the hive takes a bee out; A again releases it: set down to patrol,
  ↓ to stay still, while moving to throw, ↑ to toss up, ↓+direction to swoop down
  through your platform. Bees sting and block monsters and anyone can stand on
  them. S calls the bees home (or picks the hive up when you're next to it). Leave
  the ring for 3 s and the hive packs up. A hint above you shows what A will do.

## Chests and keys

Chests are personal objects (`src/game/loot.ts`). F picks yours up (slower, lower
jumps, no class actions) and sets it down; ↓+F opens it with a key of its tier or
better, and the loot spills out to collect. Monsters damage chests; a damaged
chest drops a tier (a wooden one smashes). Knocked out while carrying, you drop it
and have 5 minutes to get it back. Keys come from your own barrels around the
map: any hit or dash breaks one and its key waits 15 s. The ring holds 3; extras
go to the bank. Items in chests are placeholders until the real attachments,
hats and equipment are designed.

## Boss altar

Sealing a burrow sometimes leaves a summoning token (60% for rare burrows, 12%
otherwise), carried like a chest. F at the altar places it; other adventurers add
tokens too, up to one short. Three wake the altar and summon the Bat Matriarch
(`src/game/altar.ts`): she hovers, summons bats, swoops along a line she shows
first, and drops rocks on a marked spot. Knocks fill her stagger bar; when full she
crashes down for 5 s and takes much more damage. Rewards go by your hits: 1–4 a
sack, 5–14 wooden, 15–29 silver, 30+ gold.

## Skill trees

`src/game/skills.ts`: three paths per class, rows that open as you spend points
in a path, prerequisites and ranks. All placeholders except the pirate's
"Roll me down" (riding rolling cannonballs). Points are free for testing.

## Art

The droplet art in `src/assets/` is © Josh Bertin, all rights reserved.
