# Art: the 3D world

Run `npm ci` and `npm run dev` with Node 24; `npm run build` for production. The game needs WebGL 2. The simulation is unchanged by any of this: collision, timing, drops, recipes and controls all stay in `src/sim` and `src/game`, and the 3D layer only reads them.

## How it's drawn

Two canvases, one over the other:

- **Three.js, underneath** (`src/render3d`): the sky, terrain and every model. Its camera is orthographic and measured in simulation pixels (flat side view), so a model stands exactly where its entity is. Three's y points up, the simulation's down: a model at world (x, y) sits at Three (x, -y).
- **Pixi, on top, transparent** (`src/render`): HUD, menus, names, health bars, attack warnings, aiming guides and effects. Each 2D entity view still syncs every frame (it works out squash, lean, recoil and so on); the 3D view then follows it and hides the 2D body it replaces.

| File | What it does |
| --- | --- |
| render3d/models.ts | Finds every GLB in `assets/droplet-motion` (player rigs, original creatures and props) and `assets/droplet-models` (the revised creatures, barrel, chests and Rainwood tree), and loads them. A revised model replaces the original of the same name. Clip lengths and looping come from each folder's `motions.json`. |
| render3d/rig.ts | One rigged model: a skeleton clone, its own materials, one animation mixer. `play` crossfades, one-shots hold their last frame, `hold` poses a clip at a time (the pirate's charge), `glow` flashes, `hue` tints adventurers. |
| render3d/views3d.ts | `VIEWS3D`: a 3D view per entity kind, an open table like the other registries. Each view picks its clip from simulation state (see below). Defeated monsters play Defeat after the entity is gone. |
| render3d/scene3d.ts | The WebGL canvas, camera, Watershed lighting, pooled terrain, and the view lifecycle. |
| render3d/sky3d.ts | Underleaf canopy with mirrored repeat and 12% parallax outdoors, cave painting underground. |
| basin/ground.js, village.js, creatures.js | Watershed models still used: terrain and ledges, all scenery, and small props without a rig (crates, chests, keys, relics, pickups, grape and spiked balls). |
| render/uiart.ts | The handoff's UI art (`assets/droplet-motion/UI`, `Keyring`): nine-slice panels (18-unit border, 2× art), skill-node states, bars and icons (4× art). Live text is drawn separately. `render/enamel.ts` remains as a fallback for labels with no icon. |

## Camera panel and depth (`render3d/camera.ts`, `client/camerapanel.ts`)

The game starts in the depth view (`DEFAULT` in `camera.ts`: the art kits' starting point, 22° lens, 15° angle, activity plane 90, scenery depth 1.2, back rows on). The Camera panel (V, or the Camera button: bottom left, or in the top row on a touch screen) changes the camera live and remembers the choice on that device. Its rows come from `SLIDERS` and `TOGGLES`; "Depth (default)" and "Flat view" (the orthographic view the game had before) are presets.

- **Perspective** (0–60°): 0 is the flat orthographic view; above 0 a perspective camera with that lens. Whatever the lens and **Angle** (−20° looking up to 45° looking down at the middle of the screen), `aimPerspective` frames the play plane (z = 0) exactly as the flat view does, so gameplay, names, bars, warnings and aiming arcs line up as before (tests/camera.test.ts checks this).
- **Scenery depth** (0–3×) scales `depthOf`: characters, monsters, props and the ground's front sit on the play plane; doors, the bank and the altar just behind the path (monster nests are on the action line); lamps and signs further back; trees further still. Things you stand on stay on the plane: a house (its roof is a ledge) keeps its front face there (`Look.standable`). Someone standing on a roof is drawn back along the roof's ridge (the house's middle, `ROOF` in views3d.ts), easing there as they step on and back as they leave, so they visibly walk along the roof, not its front edge; only the drawing moves.
- **Activity plane** (0–200 px): how far back from the ground's front edge characters and monsters walk; the ground's front face comes toward the camera by that much. Ledges, gates and spikes stay on the plane.
- **Haze behind the path** (0–3×): none on the activity plane, then thickening smoothly with distance behind it (1 − e^(−d/1800), d beyond 30 px behind the plane: about 10% at the trees and houses beside the path, a quarter at the back rows, half at the far row), so the playable plane is always the crispest thing on screen. Outdoor haze levels off at 44% so distant paint stays visible. The cave curve replaces three.js's linear fog curve (`ShaderChunk.fog_fragment` in scene3d.ts), which went from clear to hazy over a short stretch.
- **Contrast behind the path** (0–2×, `render3d/post.ts`): the activity plane keeps full contrast; behind it, darks and lights drift towards a middle value the further back they are (Hollow Knight, Ori), while every shape stays sharp. Full contrast for 50 px behind the plane, then 0.7·(1 − e^(−d/700)) of the way to the middle value (0.65 outdoors, 0.22 in caves): about a third at the trees beside the path, half at the back rows, nearly two thirds at the far row. Only the value moves; colours are kept. The backdrop counts as 1200 px back, so it sits calmly behind the far ground. The backdrop and the world are drawn into one image with the world's depth, and one full-screen pass does the contrast and the haze (mixed exactly as three.js mixes its fog, so the haze looks the same with it off). At zero contrast the outdoor pass still applies haze. Caves use fog alone at zero contrast. A distance blur was tried here first and dropped (2026-12-21): it made the game look out of focus.
- **The far ground (`backland` in depth.ts)**: outdoors, one continuous strip per room that follows the ground's real level: in each column, the top of the solid that rises from the room's floor (floating islands, shelves and planks don't count). Pieces narrower than 160 px (spike pillars, notches) take their lower neighbour's level, so there are no slits; its scenery bed sits 45 px below that level, runs from just behind the path's ground back past the far row, and reaches down below the room, so steps between levels are closed cliffs and nothing can be seen under it. The far row stands on it. The strip, and the path's own ground, carry on 2400 px past the room's ends, so the camera never sees where the world stops. (Before this, the far ground was a 400 px slab behind each wide floor only: slits at pillars and stairs, gaps under slabs, raised areas ending in mid-air, and open world ends.) A test checks the level rule.
- **The horizon** uses textured 3D hills. The ground continues from the path with matching Rill paint and UVs, slopes down to a level bed for the scenery, then rises into broad ridges in front of the canopy painting.
- **Switches**: Back rows (trees and rock banks behind the path, and a far row on ground of its own that starts where the ground under the path ends), Zoom on big moves (camera moments: `MOMENTS`, display only).

## Art kits (`src/kits`, `render3d/kits.ts`; handoffs in `assets/<Kit>/HANDOFF.md`)

Kits delivered as code are copied unchanged into `src/kits/<kit>`; their textures were converted to WebP (about 6.5 MB to 1.3 MB). Kit model files load through `models.ts` as `<Kit>.<file>`. Everything loads on demand and the old drawing stands in until it arrives.

- **Rill, painted ground (perspective only)**: `solidRects` (depth.ts) turns a room's solid tiles into rectangles (columns with the same run joined; spike runs kept apart); `paintedGround` builds each with the kit's `ground(width, height, front, back, kind)` (top from the Activity plane setting forward to the ground's front edge and back by kind: dirt 700, stone 300, cave/rock 200; spike runs keep the full front like the ground beside them, so the path's ground never breaks; short shelves are shallower) and merges per material in 1280 px chunks: a few draws per room. Rebuilt when the map changes, or when the Activity plane setting has settled, never stretched. Gates keep their own art. Sparse shrubs sit just inside the front lip. The flat view still uses the baked terrain cards.
- **Grove** remains available for tree placements without an Underleaf replacement.
- **Terrain transitions** use the existing painted textures. Cliff pieces sample exposed slate at the same world height so rock strata line up across steps. On meadow banks, turf wraps over the lip and soil gives way to slate along an uneven edge. At Old Quarry, the path, cliff face and hillside share a 420 px transition centered on the zone edge. The paint grain breaks up the boundary into patches. Walkable heights and silhouettes still come from the terrain mesh.

- **Rill rocks**: the back rows also get the kit's rock banks and stacks, kept within the ground they stand on; the far row stands on its own lower ground (not in caves, where the painted cave is the distance).
- **Levels of detail by plane (`render3d/lod.ts`)**: where a thing stands decides which levels it may use, then its size on screen and the camera angle choose (each kit's thresholds, with a margin so nothing flickers): the activity plane and things beside it (trees along the path, the village) use near or middle detail; the back rows middle (far cards when small); the far row, in the haze, the far cards (middle when the camera looks down steeply). Touch screens skip near detail. Each level loads only when something first wants it; the nearest loaded level stands in meanwhile. The back and far rows are merged per species and material (a few draws a room) and rebuilt when their level changes.
- **Sedge, ground cover (perspective)**: grass, daisies and ferns scattered over meadow runs (`scatter`, a clear band along the path, smaller plants in front), sparse moss stones on stone; one instanced draw per room, built with the painted ground.
- **Leaf platforms** (`render3d/leafPlatforms.ts`) use the existing one-way surfaces. A gold midrib follows the landing span. The blade, rolled edges, midrib and stalk share one lit material and reuse the Bramble leaf, petal and stem UV regions without another texture. The blade costs 1,440 triangles, plus 20 per stem segment and 64 per shoot. Each stalk bends toward the back and samples the next solid floor beneath its midpoint. Room meshes rebuild after terrain edits. Reach still draws floating islands.
- **Hollow, burrows (both views)**: sealed, rumbling and open, plain or rare; each state's file loads when first needed (the built-in mound stands in). The opening leans toward the camera each frame (`follow`, morph weights). The 2D label, seal ring and brood threads stay.
- **Briar, wall spikes (both views)**: thorns on earth, steel on stone, on each exposed side of a spike tile, driven by the tile's timer (`spikeOut`, `spikeWarning`) with the kit's warning glow; on the activity plane in both views, and in perspective a second row at the ground's front edge so they read from either side; the 2D spikes stand down once these are in. Fetched when spikes come within a couple of screens.
- **Underleaf** uses the Bramble and Copse libraries via `combine.mjs`. The loft, wide acorn and fallen shell sit on scenery, with a fourth acorn behind them. The game selects one mesh per placement using projected width for houses and height for plants. Brook supplies the fountain and anvil. The fountain keeps its painted jets.
- **Water** uses the study’s pool and drip effects in the live scene. `garden.ts` resolves the reference cameras into room coordinates and checks landing surfaces again after a gate changes. Run `node assets/bake-underleaf.mjs` to regenerate `src/render3d/drips.json` from the original near meshes. Preserve the baked paths if only vertex ordering changes.
- **Estuary** supplies the doors, bank, tower, tents, altar, pedestal, lamp, flag, sign, post, fire, rubble and gate tiles. Only near and middle detail ship.

## Layers (`render3d/layers.ts`)

Every object stands on one named layer; the layer sets how far behind the activity plane it's drawn and what it may do.

| layer | depth behind the path | can be used | shows text | what's on it |
|---|---|---|---|---|
| play | 0 (the activity plane) | yes | yes | droplets, monsters, field objects, chests, ledges, monster nests (burrows) |
| path | 40 | yes | yes, on it | doors, bank, altar, workbench, hive, relic pedestal |
| props | 80 | no | yes, on it | signs, signposts, lamps, flags, fountain, campfire |
| scenery | 190 | no | no | houses, trees, tents, tower, rocks, cave spires |
| back | the back rows (360–650) | no | no | the room's dressing |
| far | the far row (1150–1550) | no | no | the room's dressing, in the haze |

Depths are at Scenery depth 1 (the setting scales them); in the flat view layers only order the drawing. Rules: anything a player uses is on `play` or `path`; text and labels belong to their object and are drawn where it really is (the overlay is scaled by D/(D + depth) about the eye, so a sign's words sit on its board at any lens and angle), and objects on `scenery`, `back` or `far` show no text at all. Houses are scenery at normal depth. Actors pass through their silhouettes. Overlays that mark the play plane itself (the hive's ring, and a burrow's seal ring and threads if a map moves one back) stay put (`OVERLAY_STAYS`). Each kind has a default layer (`KIND_LAYER`, and `DECOR_LAYER` for scenery by type); a placed object can name its own (`"layer": "back"` in the map data) and the rules follow. The village sign's and signpost's words sit on the models' own boards (`MODEL_TEXT` in views3d.ts: the signpost has two arrows, so the two places to the right share the top one; long names shrink to fit). A test checks every placed object has a layer and everything used is on a usable one.

## Players: one body, worn equipment (`render3d/equipment.ts`)

Every droplet (the three classes, the adventurers and Elder Drip) is the same body: Tarn's `player.glb` (the SourceDrop body plus Elder's Greet), one rig with all 30 moves (each class's moves; the beekeeper's recall is `BeeRecall`). What makes a class look like itself is what it wears, from the Regalia kit: the pirates' and beekeepers' hats on `HatMount` (closed hats: the body's `SpikeCovered` shape key tucks the spike in), and the luchador's masks, skinned to the body's Body and Crest bones at load so it follows the face through squash and tilt (the kit's `wear.mjs`). Elder wears his kit (glasses, moustache, staff) on the Body bone and no hat. **Class hats (the Regalia kit, `assets/Regalia`):** five levels per class (15 models, `hat.pirate1` … `hat.lucha5`), replacing the Headgear kit's three (which are Regalia's level 3 designs). The game side is data in `content/gear.ts`: `HAT_LEVELS` (the adventurer level and workbench cost of each hat level: 1, 5, 10, 15, 20), `HATS` (each class's hat names) and `HAT_IN_CHEST` (which levels each chest tier can hold). A hat item carries a `look` (`pirate3`); the droplet wears `hat.<look>` and changes it live when the player changes hats in the Gear screen (bare-headed if they take it off). Everyone starts with level 1 of every class; adventurers wear level 1. Hats are a look for now. `EQUIPMENT` is an open table: one entry and a GLB per new hat, cape or accessory; one piece per slot (headgear is one slot, mask included). `COSTUME` is what each class wears by default; `wornBy(cls, extra)` lets the gear system put something else on later. What a droplet wears never changes how it plays (`cls` still picks the moves). Adventurers' colours tint their headgear too. The pirate's cannon stays its own model.

## The other kits from 2026-12-21 (each `assets/<Kit>/HANDOFF.md`)

- **Eddy**: a model per shot (`ballModel`: grape, spiked, hot, shadow, plain, in that order; the glow and the shadow's fade stay effects on top), the boulder, the three ingredient pickups, and the altar token. (Its fallen droplet isn't used: every monster keeps its own model as a corpse, below.)
- **Shoal**: bee (rests at a three-quarter turn, 0.99, turning to 1.28 to attack: the kit's patch), bats, swift and brood bats, brute.
- **Stag**: the shieldbearer beetle and its bark sheet, using Tarn’s animation tracks. Only the head and abdomen are solid. Painted cutouts form the appendages and the bowed bark sheet.
- **Tarn**: skull zombies, the crowned big skull, the Stone and Quarry golems (Strata), the shared player body and Elder's kit.
- **Mantle**: the Bat Matriarch.
- **Tributary**: wood, silver and gold keys, the three item drops, the three relics (Echo Crystal, Dripstone Heart, Roost Feather), and cave spires: `stal` hangs from ceilings, `stalagmite` and `cryst` stand in the cave's rows (asked for on entering a cave; the built-in ones stand in until they arrive). Its hive is left out: the Mead kit owns the hive.
- **Slip**: crate, sack and the pirate's cannon.
- **Mead**: the keeper's hive (609 triangles, an open doorway facing the camera, bees return into it); it replaces the motion library's hive and Tributary's.

Files a later kit replaces aren't loaded or shipped (the old class rigs, the original and revised creatures, the old props). Start download on a phone went from about 15 MB to 8.5 MB, and village draws from 103 to 74.

## Shaders compile off the frame (`render3d/warm.ts`)

The first time a new kind of material is drawn, the graphics driver compiles its shader and three.js waits for it: a stall of a tenth of a second to over a second on a real graphics card, right as something new comes into view (four of them in the first few seconds of walking out of the village). Now a renderer rule: each frame, before drawing, meshes whose material is new or changed are handed to the driver to compile in the background (`WebGLRenderer.compile`, for the target the world is drawn into); a mesh whose shader is already there draws the same frame, and one still compiling is kept out of the draw (camera layer 31) and comes in when it's ready. Things in the scene but out of view are compiled ahead too. The loading screen stays until the first shaders are done. Nothing per model: new kits and monsters get it for free.

## Loading screen (`client/loading.ts`)

The painted luchador loop (`assets/loading`, its two paintings as WebP: 5 MB of PNG to 0.6 MB) shows while the game starts, with the real progress (each start model, the 2D art, the sky and the UI art), and fades out a few frames after the game first draws. Then the loot models (chests, keys, pickups, sacks, the altar token, item drops: `LOOT_MODELS` in views3d.ts) load in the background, since loot can drop anywhere the moment something dies; a chest is never first seen as its 2D drawing.

## Performance

Measured on an emulated phone (844×390 screen, 3× density) in Dewdrop Village: 458 draw calls per frame on a 1688×780 canvas before, 86 draw calls on an 844×390 canvas now (a quarter of the pixels). Stone Hollow went from 223 to 50 and the cave from 81 to 28.

- **Low graphics** is an opt-in switch at the top of Camera (V). The choice survives camera presets and relaunches in `droplet-low-graphics`. Low pauses adaptive scaling at 0.8× (36% fewer world pixels than 1×), skips the depth pass’s 4× multisampling and hides alternate background sedge clumps. It keeps the textured hills, lighting, water, leaf motion, characters and HUD. An explicit `?res=` still takes priority for comparisons. Turning Low off restores the previous adaptive level.
- **Leaf platforms** share two meshes per room. Both modes sort leaves by x once and limit the submitted indices to the camera span, including a margin for bent stems and perspective. Animation and collision still run independently of the draw range.
- **Adaptive resolution** (`render/quality.ts`): the 3D starts at 1× and steps up toward the screen's density (max 2×) while frames stay steady, stepping back down (and staying down) if they run long. It never drops below 1× on its own. The HUD and menus stay at 1.5× or more so text is crisp. `?res=1.5` pins a resolution (`?res=0.75` for a weak graphics chip).
- **Terrain as baked cards** (`render3d/terrain.ts`): the camera never turns and terrain only changes when a gate or door changes tiles, so blocks of terrain (10 tiles a side) are rendered once into images and shown as flat cards between the scenery and everything else. Blocks a gate changes are redrawn; a block that isn't ready yet draws its tiles live, so nothing pops in. `?bake=0` turns it off for comparison (the pictures match pixel for pixel below the grass line).
- **Rainwood trees** are one trunk and one leaf mesh each; the leaves' sway runs in the shader (same motion as wind.js, which turned 29 cards to a camera that never turns).
- **The game loop** runs at most 4 simulation steps per frame, so one slow frame can't snowball.
- **Models load as they're needed** (`render3d/models.ts`): the game starts with the three class rigs, their deployable models, wall spikes and whatever is around the starting spot. Every 3D view declares the model files it needs (`NEEDS3D` in views3d.ts); everything within a few screens of you, and around the far side of any door in range, is fetched ahead. Before checking model readiness, `hideModelArt` hides the Pixi body and keeps gameplay overlays visible. A new kind of model needs its line in `NEEDS3D`.
- **The simulation** (`sim/world.ts`): a 128 px spatial grid rebuilt each step (`World.near`) so cannonballs, bees, shields, slams and things in flight only check what's nearby; a cached player list (`World.players`); ledges and standable tops bucketed by column for movement. Anything more than 1800 × 1400 px from every player sleeps and carries on when someone returns; features list kinds that must keep running far away (`awake` in a Feature: relics, lost chests, golems, the Matriarch). A heavy fight went from 4.6 to 1.7 ms per step.
- **Readout**: `?perf` in the address shows frame rate, frame time, simulation cost, draw calls, triangles, resolution and models loaded under the HUD (`?perf=0` hides it again; it also shows with the debug overlay).

## Which clip plays

Simulation timing is the authority: clips follow what the sim is doing and never delay it.

- **Droplets:** Knockout when down, Hurt when hit. One-shots for moments: luchador Throw / TossUp / Chop / Slam / Signature, pirate Fire / Lob / Skim / FireDown (Through the Deck), beekeeper PlaceHive / LiftHive / Grab / SetBee / Release / SendDown / Throw / TossUp / BeeRecall (calling the bees home), Land on hard landings. Holds: Grab / Carry, Dive, Charge (posed by charge time), Recall (Call of Iron), Ride (on a ball), Dash. Then Jump / Fall / Run / Idle. Elder Drip waves when you walk up.
- **Hands full:** a droplet holding something (a grabbed monster, a bee, a chest or relic) skips the hard-landing clip (Land drops the arms) and keeps its holding pose.
- **Zombies:** Held, Thrown, WindUp, Lunge, Recover, Hit, Walk, Idle; brute Lift and Hurl; shieldbearer Guard, Plant, Retrieve.
- **Corpses (every monster, one standard change):** a monster keeps its own model when it dies. `Rig.corpse(k)` (rig.ts) drains its colours toward grey, cools and darkens them (k from 0 to 1, eased in over a quarter second); a limp body plays Held in a luchador's hands, Thrown in the air and its Defeat clip where it lands; one that bursts plays Defeat with the same look as it fades. Bats and the boss take the same look. A new monster gets it for free by being a rig.
- **Golems:** Hop, Down, WindUp, Slam, Walk, Idle.
- **Bats:** Held, Thrown, Hang, Unfold then Swoop, Rise, Hover. **Matriarch:** Down, Summon, WindUp, Swoop, CarryRock (with the boulder), DropRock, Hover. **Bees:** Held, Thrown, Swoop, Patrol, Still, Hover.
- **Bees attack, they don't tumble:** thrown, tossed or swooping, a bee turns side-on (1.28), points along its flight path, holds its Swoop pose and plays Sting on each hit; settled, it rests at a three-quarter turn (0.99).
- **Ground monsters:** zombies and big zombies are bouncing skulls, the shieldbearer a stag beetle, all turned 0.49 toward their side and mirrored by facing; the brute (Rainjaw) is 1.5 and turned 0.67. The wisp is a fixed double-sided sheet (Tarn). Golems are articulated rock with loose fists, at entity size (the Quarry Golem above size 1).
- **The beetle's bark shield** is its own model: planted (33 up, turned 0.87), carried (40 up, turned 1.08, tipped -0.165), flat (6 up, lying down), and spinning around its centre when held or thrown. Plant stretches to fit the 0.35 s warning (0.9 s when turning round).
- **Chests and barrels** are drawn larger (chests 1.35×, barrels 1.15×) so they don't read as flat sprites. Chests turn on one axis to show a side (alternating by entity); barrels are tipped to show their tops and slowly sway back and forth through 90° (`PROP_LOOK` in views3d.ts). Collision is unchanged.
- **Chests:** wood, silver and gold models; a cracked chest swaps down a tier, and an opened chest plays its lid opening (Open, 0.38 s) after the entity is gone.
- **Props:** the cannon follows the 2D cannon's aim and recoil; balls scale with radius and spin, each shot type its own model, glowing red when hot, faded when shadow.

The keyring hangs at each player's `KeyringSocket`, projected to the screen, at 24% of body height, showing their keys in order (W wood, S silver, G gold).

## Adding art

Follow the [asset pipeline](assets/PIPELINE.md) for silhouette, UV layout and painted surface review.

A kit that replaces models by name goes in `REPLACING` in `models.ts` (later kits win; leave out files a kit says not to use). A new monster: its GLB, its clips in a `motions.json`, and `VIEWS3D.<kind>` and `NEEDS3D.<kind>` in `views3d.ts` (copy a nearby view). A new still prop: a GLB, a `still(...)` view and its `NEEDS3D` line. A new hat or accessory: a GLB and an `EQUIPMENT` entry (equipment.ts). Anything without a 3D view keeps its 2D drawing.

## Limits

Run `npm test` for the simulation and the Watershed mesh checks. `Viewer.html` and the `.blend` sources in the handoff are not bundled. Superseded model files aren't shipped.
