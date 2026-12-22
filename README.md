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

Append `/?test=physics` to the local server address to open the Ricochet room.
Tap A twice to start a chain throw, H to refill heat and R to reset the room.

## Controls

| Keyboard | Gamepad | Does |
| --- | --- | --- |
| ← → | Left stick / D-pad | Move |
| Hold ↑ by a hanging vine | Stick or D-pad up | Climb facing the platform. Release to hang, move sideways or down to let go. |
| ↑ or Space | A | Jump (↓ + jump drops through a ledge) |
| A | X | Main action (pirate: hold to charge, release to fire) |
| S | Y | Signature move |
| D or Shift | B | Dash |
| F | RB | Use: talk, go through doors, pick up / set down a chest or relic; ↓+F opens a chest with a key |
| K | Start | Skill trees (arrows move, A learn, S take back, K close) |
| I | RT | Gear: what you wear, your bag, your adventurer level |
| V | | Camera panel for Low graphics, perspective, angle and depth |
| ` (backtick) | Select / View | Toggle the debug overlay |
| F11 | | Browser full screen |

**Testing speed:** add `?perf` to the address for a frame-rate and draw-call readout
(`?perf=0` hides it). `?res=1.5` pins the render resolution; `?bake=0` turns off the baked
terrain. See ART.md, Performance.

**On a phone or tablet** (landscape), on-screen controls appear by themselves. The left
thumb is a stick that appears wherever you touch the left side: left and right move,
up and down aim and do the ↑/↓ moves (↓ + Use opens a chest). The right thumb has
Jump and the class's action (Grab, Fire, Bee; hold to charge), with Dash, Sig and Use
around them. Camera, Gear and Skills are at the top. In a menu the stick moves,
Choose learns, Undo takes back and Close closes. The page can't be zoomed, scrolled
or have its text selected while you play (`src/client/touch.ts`).

## How the code is laid out

```
src/
  sim/      The engine. One physics engine every object lives in, stepped at a
            fixed 60 Hz. No drawing, no DOM, no Math.random: it can run in a browser,
            in tests, or later on a server for online play.
  game/     The rules, as Features (see below): classes, monsters, burrows, loot,
            the altar, towns, the bank...
  content/  The world, as data: maps, zones, and what's placed where.
  render3d/ Three.js: the world in 3D (sky, terrain, rigged models), under the Pixi
            layer. Reads the simulation, never changes it. See ART.md.
  render/   PixiJS on top: HUD, menus, labels, warnings, effects. Reads only.
  client/   Keyboard and gamepad, turned into one input record per tick.
  assets/   Art.
tests/      Headless tests of the simulation and the maps.
```

## Adding to the game

The engine is built to grow without rewiring. There are three places things go:

**Content (`src/content/`)** is the world as data. An `Area` is a tile grid plus
ledges (planks and islands), zones (towns and monster regions), and a list of
objects to place (`{ kind, x, y, ...settings }`). The overworld is
`src/content/overworld.ts`; `src/content/types.ts` says what every field means.
Adding a town, a region or a building is editing data.

**Features (`src/game/registry.ts`, listed in `src/game/features.ts`)** are the
rules. Each part of the game is one Feature object that says what it adds:

| A Feature can add | For example |
| --- | --- |
| `behaviors` | how a kind of thing acts each tick (`zombie`, `bee`, `npc`) |
| `systems` | world-wide rules (collisions, regions, spikes) |
| `spawners` + `markers` | objects that level data can place, and grid characters for them |
| `classes` | player classes |
| `monsters` | monster types regions can use, by name |
| `use` | what F does near something (bank, altar) |
| `commands` | menu actions sent to the game (`bank:take:0`, `learn:roll`) |
| `onDestroy`, `onSeal` | hooks (a barrel drops its key; a sealed burrow may drop a token) |
| `onKill`, `onTravel` | hooks for any kill (quests count them) and for going through a door |
| `bosses` | bosses that can be summoned by name (an altar, or a quest lair) |
| `ai` | special monster brains by name (the brute, the shieldbearer) |

Write a Feature in its own file, add it to the list in `features.ts`, and it's in.
Features find each other's things by name at run time, so they don't need to
import each other. A region can already list monster types that don't exist yet
(`brute`, `shield`): until someone registers them, zombies stand in.

**Looks (`src/render/`)**: each kind of thing registers a view by name in `VIEWS`
(`views.ts`); scenery types are a table in `worldviews.ts` (`DECOR`), tile looks
are in `scene.ts` (`TILE_LOOKS`), and menus the game can open are in `menus.ts`.
Anything without a view shows as a labelled pink box, so nothing new is invisible.

## The overworld

`src/content/overworld.ts` is the toy's map: Sunny Meadow, Dewdrop Village,
Bramble Ridge, Crossroads Camp, Stone Hollow, Windy Peaks, Lookout Outpost and the
Old Quarry. Towns are safe: monsters turn back at the edge, nothing spawns inside,
and you respawn at the last town you stood in. Each town has a bank counter (the
same bank everywhere): F while carrying a chest banks it (5 chests), F otherwise
opens the bank to take chests out or move keys between your ring and the bank.
Other adventurers wander the towns and chat. Spike walls push their thorns out on a
timer; touching them hurts, and a monster thrown into them takes far more damage.

## The world, rooms and doors

`src/content/world.ts` lists the areas and where each sits in one big map: the
overworld, then the cave beside it. Each area is a room: the camera stays inside
the room you're in, and each has its own look (`style: 'outdoor'` or `'cave'`).
Coordinates inside an area are its own; the engine shifts them into place.

To add a dungeon: write an area like `cave.ts`, add it to `world.ts`, and join it
up with a pair of doors (`{ kind: 'door', id, to, needs? }`). A door with `needs`
stays sealed until that world flag is set. Gate tiles (`+` in a grid) are solid
until a `{ kind: 'gate', flag, x, y, w, h }` over them sees its flag set; then they
vanish and the floor around them reshapes. Flags are world-wide.

## Quests

Quests are data on the world (`src/content/quests.ts`), handed out by a giver
placed as `{ kind: 'giver', id, name }`. A quest is a list of stages; each has a
goal (`talk`, `kill` some kind in a zone, `deliver` a relic, `end`), what the giver
says if you ask early, and what happens when it's done (the giver's reply, flags to
set, keys, an item at a named spot). A stage can keep a relic on its pedestal
while someone is on it (it reforms there if lost) and wake a boss when someone on
it walks into its lair. Progress is per player; the quest tracker is top right.

Elder Drip's quest (from the toy): defeat 4 bats in Windy Peaks, then he opens the
cave door by the bank. Carry the Echo Crystal, the Dripstone Heart and the Roost
Feather up to him one by one (each opens the next gate down and gives a silver
key), then defeat the Bat Matriarch in her nest at the bottom. She leaves Bat Wings
(a jump boost: equipment boosts are capped, see `game/gear.ts`); report back for a
gold key.

## Adding something to the field

Everything on the field is one kind of object (`src/sim/entity.ts`), and what it
can do comes from its flags, not its type:

| Flag | Means |
| --- | --- |
| `grabbable` | Can be picked up and thrown (the luchador grabs these) |
| `hittable` | Takes damage from blows, flying objects and blasts |
| `standable` | Others can stand on its top |
| `heavy` | Thrown slower, pushed less |
| `plug` | Plugs a burrow when resting on it |
| `noPush` | Moves itself; blasts and flying things don't shove it |
| `boss` | Knocks fill a stagger bar instead of moving it |

Crates in the main game belong to the combat zone where they spawn. Carrying
one across the boundary or knocking it out of the zone breaks it into splinters.
A fresh crate appears at its original spot after three seconds of game time.
Crates grip the ground, but keep their momentum in flight. You can throw one
into a monster, stand on it or use it to plug a burrow.

Thrown monsters and props follow three rules in `src/sim/physics.ts`.

- Walls, ceilings and planted shields reflect the incoming component of speed.
  Floors and ledges give a softer bounce until the body settles.
- A direct hit transfers momentum according to mass. A glancing hit keeps
  the sideways motion. Bosses and anchored breakables act as fixed bumpers.
- Only bodies closing faster than 200 px/s along the contact normal deal
  collision damage to each other. Once they separate, a wall return can
  score immediately. Tune the speeds and rebound fractions in `REBOUND`.

Stack `|` cells vertically to make one solid upright log. Vary the heights of adjacent logs to make stump steps, or place a vine ledge beside a tall face.

Maps are text grids (`src/content/`): `#` dirt, `%` stone, `^` spikes, `=` ledge,
`P` start, `z` zombie, `c` crate, `A` boss altar. A jump rises about 3 tiles (125 px), but only 110 px
while carrying a chest. So every spot must be reachable with steps of up to 120 px,
and from every spot you must be able to get home carrying a chest, which means a
way back with steps of 80 px (2 tiles) or less. A test (`src/game/levelcheck.ts`)
fails and names the spot if a level breaks either rule.

## Burrows and regions

All nine combat arenas use destructible nests. Gold pennants mark the edges,
and the HUD tracks the current arena, remaining targets and reward countdown.
Each cycle chooses one site per elevation from five possibilities, keeping
the targets apart. Normal nests have 180 HP and rare nests have 270 HP.

| Arena | Nests | Possible sites | Temporary playtest |
| --- | ---: | ---: | --- |
| Sunny Meadow | 2 | 10 | `/?test=meadow` |
| Bramble Ridge | 3 | 15 | `/?test=ridge` |
| Stone Hollow | 3 | 15 | `/?test=hollow` |
| Windy Peaks | 3 | 15 | `/?test=peaks` |
| Old Quarry | 3 | 15 | `/?test=quarry` |
| Echo Cavern | 2 | 10 | `/?test=echo` |
| Dripstone Depths | 2 | 10 | `/?test=depths` |
| Roost Hollow | 3 | 15 | `/?test=roost` |
| Matriarch's Nest | 2 | 10 | `/?test=nest` |

Ground monsters jump toward open landing spots as they emerge. Bats spread
out among available roosts. Follow the diamond arrows and climb vines with ↑
to reach upper tiers. Attack nests directly or bank monsters and crates into
them. Breaking the last nest rewards contributors and starts 45 seconds of
calm. Surviving enemies stay in play. The Matriarch encounter and quest
rewards remain separate from clearing her arena.

The temporary links use the main map without writing a save slot. R rerolls
the arena and C restarts with the next class. Quest progress starts fresh.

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
  through your platform. Throw or swoop a bee into a crate to lift it and drop it
  on enemies below. Bees sting and block monsters and anyone can stand on
  them. S calls the bees home (or picks the hive up when you're next to it). Leave
  the ring for 3 s and the hive packs up. A hint above you shows what A will do.

## Chests and keys

Chests are personal objects (`src/game/loot.ts`). F picks yours up (slower, lower
jumps, no class actions) and sets it down; ↓+F opens it with a key of its tier or
better, and the loot spills out to collect. Monsters damage chests; a damaged
chest drops a tier (a wooden one smashes). Knocked out while carrying, you drop it
and have 5 minutes to get it back. Keys come from your own barrels around the
map. Each player starts with four barrels. Another can appear every 30 seconds,
up to eight at a time. Any hit or dash breaks one and its key waits 15 seconds.
The ring holds three keys and extras go to the bank. Items in chests are placeholders until the real attachments,
hats and equipment are designed.

## Brutes, shieldbearers and golems

- **Brute** (Stone Hollow, Old Quarry): grabs a smaller monster on its floor,
  lifts it overhead for a second (the warning), then throws it at you. Hit it
  during the lift and it drops the monster.
- **Shieldbearer** (Stone Hollow): when you come near it stops and plants its
  shield, which is its own field object. A planted shield is a wall: it blocks from
  the side, bounces thrown things and cannonballs back, you can stand on it, and
  blows can't reach past it. Get round the back and it picks the shield up and
  turns. A full-charge cannonball or a thrown big monster knocks it flat. A
  luchador can rip the shield away while it's carried (or planted, with 50 heat,
  costing 30) and throw it.
- **Golems**: one on Stone Hollow's widest floor, a bigger one in the Old Quarry.
  A golem plods between spots and shows where and when it's going. Touching it
  hurts; get close and a red circle grows while it winds up a ground slam that
  throws everything inside. Knocks fill its stagger bar; when it's down it takes
  much more damage and a luchador can boss-slam it once. It crumbles into a chest
  for everyone who hit it 3+ times (a sack for fewer) and rebuilds 30 s later.

Special monsters plug in as brains (`ai` in a Feature): a zombie whose `data.ai`
names one runs it instead of its usual walk.

## Adventurer level, gear and crafting

Choose one of three local character slots on launch. A new character commits to Luchador,
Pirate or Beekeeper and starts with that class’s first hat. The game autosaves on this
device and resumes at the last town checkpoint. Practice rooms use separate, temporary characters.

Fights, quests and first discoveries grant Adventurer XP. Level 1 starts with one skill
point. Each new level adds one more. Going from level 1 to 2 costs 500 XP. Each following
level costs 300 more XP than the previous one. Adventurer level unlocks recipes and gear
at levels 1, 5 and 10. Crafting at a town workbench spends ingredients.

**Gear** comes in two kinds:
- **Adventure gear** (any class): a cape for jump height in the back slot or
  an earring for dash length in the ear slot. You can wear both,
  and every boost has a cap (`BOOST_CAPS` in `game/gear.ts`).
- **Class gear** (one class): a hat, and attachments for the fixed slots on the
  class's weapon. Hat ranks 1–5 require Adventurer levels 1, 5, 10, 15 and 20.
  Each worn rank above the first adds 0.25 seconds of heat retention for Luchadors,
  5% reload speed for Pirates or 5% downed-bee recovery speed for Beekeepers.

**Chest drops:** a defeated monster drops a chest 10% of the time (20% for big
ones) for each player who hit it, with the tier set by its toughness
(`chestTier` in `game/loot.ts`, tunable).

## Boss altar

Sealing a burrow sometimes leaves a summoning token (60% for rare burrows, 12%
otherwise), carried like a chest. F at the altar places it; other adventurers add
tokens too, up to one short. Three wake the altar and summon the Bat Matriarch
(`src/game/altar.ts`): she hovers, summons bats, swoops along a line she shows
first, and drops rocks on a marked spot. Knocks fill her stagger bar; when full she
crashes down for 5 s and takes much more damage. Rewards go by your hits: 1–4 a
sack, 5–14 wooden, 15–29 silver, 30+ gold.

## Skill trees

Press K to spend points. Each path has three tiers with two skills apiece. Learn either
skill in a tier to open both in the next one. Three points reach the bottom of a path
and six buy every skill. Refunds are free while every learned tier keeps a skill in
the tier above. Each consecutive pair below forms a tier.

**Pirate, Gunner path** (real, in order; tuning numbers in `GUNNER`, `game/pirate.ts`):
1. **Hot-Shot**: a quarter of your cannonballs come out red hot and hit 1.5× harder.
2. **Deck Storage**: 4 balls on the field instead of 3.
3. **Grape Shot**: a quick tap fires the small cannonball as usual plus 2 grape
   pellets either side of it, each hitting far weaker. Longer charges fire balls
   as before.
4. **Through the Deck**: ↓ + fire in the air shoots straight down through
   platforms to the ground below, and the kick launches you upward like a jump
   (once until you land, so you can't fly). On any ground ↓ is still the low shot.
5. **Shadow Shell**: a shadow ball follows every cannonball along the same path
   (half the hit, less knock-back; it doesn't count toward your balls).

Grape pellets are never red hot and get no shadows (the real ball in the middle
can be both): with both they shredded everything.
6. **Crack-Shot**: the cannon reloads in about a third of the time.

**Pirate, Cannoneer path** (real, in order; tuning in `CANNONEER`, `game/pirate.ts`):
1. **Roll Down**: ride rolling balls; a ball you ride hits harder.
2. **Sea Legs**: hold ←/→ while riding to push the ball that way (you stay on
   top); jumping off gives it a last kick in that direction.
3. **Wrought Iron**: your balls last 1.6× longer.
4. **Call of Iron**: hold ↑ and your rolling balls roll back toward you,
   bowling over whatever's in between. (On the keyboard ↑ also jumps.)
5. **Iron Belly**: run into a ball and it bounces off the way you hit it.
6. **Davy Jones' Spikes**: your balls grow spikes. Monsters a rolling ball hits
   get skewered on its front and ploughed into everything else, until the ball
   slows and they drop off. Big monsters and bosses are still knocked away.
   Bigger balls carry more (1 to 3).

Ball speeds for every pirate are in `BALLS` (`game/pirate.ts`): launch speed,
how quickly rolling balls slow down, and the top speed of a ridden ball.

**Luchador, Grappler** opens with **Dash Grab** and **Pogo Pile Drive**. Dash empty-handed to pick up
the first eligible enemy ahead automatically, keeping your dash speed. Heavy
enemies still require a stun or 40 heat. Crates and shields use the usual grab.

**Pogo Pile Drive** works from the first tier. A ground or diving ↓+A slam keeps its
shockwave and bounces you up with any surviving enemies once per grab.
Press ↓+A again in the air for a second slam. Signature slams finish normally.

**Unlimited Slam** shares the middle tier with **En Fuego**. Above 50 heat, press grab on solid ground
with nothing to grab or chop to pull up a rock. It crumbles after two seconds
or on impact. Throws and regular slams deal half damage. An empty rock slam
earns no heat. A dive already in progress can finish before the rock breaks.

**En Fuego**. Start a signature slam at 75 heat or higher to ignite
enemies inside its impact ring, including any you slam directly. The slam
still costs 50 heat. Fire deals 2.5% of max health every half second for
three seconds, subject to rounding and boss resistance. Another fiery slam
refreshes the burn.

**Ring Out** shares the final tier with **Double Trouble**. Hold A while carrying an enemy to bring the ring
3D ropes in from ten tiles to two over 1.35 seconds. Release A to throw and lock
the rebound point. A tap still uses six tiles or the screen edge, whichever
comes first. The ropes stretch on impact, then snap
the enemy toward your position at release. A rebound deals 20% of max health once. ↑+A still tosses upward.

**Double Trouble** completes the path.
While carrying an enemy, hold A for 150 ms facing a second enemy to grab it.
Release after the second grab to keep both. Continue holding for another
quarter second to start aiming the ropes if you know Ring Out, or tap A again to throw one.
↑+A tosses one straight up. Holding left or right adds a little drift.
Grab a second enemy and the falling one lands in your free hand. On keyboard,
you can press A near the jump apex to grab a nearby enemy as you descend. ↓+A and signature slams hit both held enemies.
Each enemy keeps its own escape timer. Crates and shields still take both hands.

**Luchador, Showstopper** adds six passives to the same controls.
**Caliente** holds full heat for four seconds. **Whirlwind Tackle** doubles
grab reach for monsters and items. **Shadow Box** gives each monster throw a
25% chance to launch a purple copy from the same spot a moment later.
**Big Star** increases size and wrestling damage by 12% above 50 heat.
**Turn Heel** transfers the entire hit to a held monster, preventing knockback.
With two monsters, the front one takes the hit. A surviving shield stays in
your grip. Items never absorb damage for you.
**Star Power** scatters ten stars on a monster slam or the first impact of a
thrown monster. Each star deals one damage to the first hostile target or
breakable it hits.

Open `?test=showstopper` for this path alone or `?test=luchador` for both
paths together. H refills heat and R resets the field.

**Beekeeper paths** use the same three tiers. Each row offers two skills per path.

| Tier | Worker Bee | Soldier Bee |
| --- | --- | --- |
| 1 | **Bee Lift** boosts jump height and slows descent while carrying a bee. **Protect the Queen** sends a nearby posted bee to absorb a monster hit and return. | **Bee Venom** poisons stung monsters for three seconds. **Dive Bomb** adds a shockwave on swoop landing. |
| 2 | **Honey Net** halves monster movement along an entire platform patrolled by two bees. **Growing the Hive** adds a fourth bee. | **Royal Jelly** restores up to 30 HP once per deployment after four seconds without damage. **Hive Swarm** sends two temporary flankers out and back on the first direct monster hit of each throw or swoop. |
| 3 | **Mobile Hive** moves the hive to the keeper with S inside the original ring. Down + S recalls bees and S beside the hive packs it up. **Vigilant Bees** increases both ring radii by 35%. | **Bumble Strike** stings each monster once per manually recalled bee. **For the Hive!** delivers a final sting to the nearest monster when a bee goes down. |

## Art

The world is drawn in 3D from the motion handoff in `assets/droplet-motion`; see
`ART.md` for how models, clips and UI art are wired in and how to add more.


The droplet art in `src/assets/` is © Josh Bertin, all rights reserved.
