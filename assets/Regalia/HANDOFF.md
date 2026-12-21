# Regalia • five tiers for each shared player class

Open Viewer.html in a WebGL2 browser. Choose a class and level, rotate with drag, zoom with the wheel and switch clips. All tiers run left to right. Lineup.png uses a slight overhead angle. Scale.png uses 25 pixels per unit and 0.49 radians of yaw as in main. Clay, UV, Wire, Front, Side, Above, Rear, Run, Dash and Carry images are separate inspections. The viewer repeats even one-shot clips.

| Tier | Pirate | Beekeeper | Luchador |
|---|---|---|---|
| 1 | Deckhand kerchief | Field straw | Canvas stripe |
| 2 | Lookout cap | Daisy keeper | Green lightning |
| 3 | Tide tricorn | Clover bucket | Red flame |
| 4 | Scarlet admiral | Apiarist veil | Night jaguar |
| 5 | Crown of the fleet | Sunflower | Sunbird |

These are visual tiers. Use level 1 for starting equipment. Persist the cosmetic selection separately from combat state. The existing Headgear items remain available. The tricorn and flame mask are level 3. The daisy hat is level 2, followed by the clover bucket at level 3. No unlock requirements or changes to gameplay, collisions or class timing are included.

## Registration

Use Tarn/player.glb once for the shared skeleton, with Tarn/motions.json and the existing shared player instructions. Exclude the player from hat loading. Register only the 15 Regalia GLBs. The keys use the game class IDs pirate, bee and lucha with a suffix from 1 to 5. Example for src/render3d/models.ts

```ts
const hats = import.meta.glob('../../assets/Regalia/*.glb', {
  query: '?url', import: 'default', eager: true
})
for (const [path,url] of Object.entries(hats)) URLS['hat.' + nameOf(path)] = url as string
```

In the current game, use src/render3d/equipment.ts as the sole owner. Add the 15 IDs to EQUIPMENT with file equal to ID and slot hat. Use mount fit for hat.lucha1 through hat.lucha5. Use HatMount and SpikeCovered 1 for pirate and bee. Point COSTUME at the level 1 IDs and pass higher tiers as extras to wornBy. Keep Elder unchanged. Check preload dependencies before deployment.

## Standalone viewer only

For each cloned player create one wardrobe after applying body tint. Pass a mutable dictionary of GLTFLoader results keyed without the hat. prefix. Add loaded records to that same dictionary before equipping. Preload the currently visible selections, then cache by ID. Reject stale asynchronous loads when a newer selection is requested.

```js
import {wardrobe} from './wear.mjs'
const gear = {}
const equip = wardrobe(playerScene, gear)
gear.pirate1 = MODELS['hat.pirate1']
equip('pirate1')
gear.lucha4 = MODELS['hat.lucha4']
equip('lucha4')
equip() // bare, spike restored
```

Use SkeletonUtils.clone for actors. Keep the body, gear and skeleton together under the facing transform. Keep the cannon, keyring and hive assets independent. Use a single wardrobe owner per player. The 10 closed hats cover the spike and sit at HatMount. All five open masks fit Body and Crest using indices 1 and 2, with the original 1.73 offset. wear.mjs adds skin data once per source geometry and binds the result to each actor. A static GLB alone cannot follow the eyes. Keep double-sided rendering and alpha testing for eye holes. Avoid tinting shared equipment materials. Retire the actor and its wardrobe together. Dispose shared textures and geometry only after final use.

## Budget and verification

One mesh, one primitive, one material and one embedded 512 × 512 sRGB texture per item. About 1.33 MiB per map as RGBA8 with mipmaps. counts.json records per-item triangle counts. All surfaces use local UV paint. Thin details use fixed folded sheets. Feather vanes and ties narrow edge-on. The pirate lining hides the reverse of the painted emblem. The field hat and kerchief intentionally use less ornament than the later pieces.

Checks cover GLB validity, spike state, socket ownership, cross-player isolation, finite transforms and sampled deformation over 30 clips. Inspect rapid changes, mask fit at animation extremes, silhouettes at crowd scale, mirrored carry, simultaneous local and remote equipment changes, and memory on target hardware in the game. The review does not include live multiplayer, effects or props.

## Source

Regalia.blend contains the 15 editable objects and packed images. Clear display translations for individual export. Preserve names, units, axes, UVs and material settings. model.py is the canonical geometry and surface paint source. Loose atlas PNGs are editing references. Place Regalia beside Tarn for rebuilding. Use NumPy, SciPy, Pillow, Three.js, gltf-validator, esbuild on PATH, Playwright and Chromium at /usr/bin/chromium. Run bash make.sh then python test.py. Blender source can be regenerated with blender -b -P source.py. Viewer.html embeds the player and models for standalone review.

## Beekeeper fit

Keep double-sided MASK rendering and depth writes for bee4. The open-front veil uses a fixed sheet with painted netting. Check shimmer and hand overlap on target devices. The sunflower brim on bee5 folds into petals. Both use HatMount with the spike covered.

