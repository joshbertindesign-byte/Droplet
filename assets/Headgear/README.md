# Headgear • shared player fitting room

Open Viewer.html offline. Use Previous and Next, arrow keys with the motion menu unfocused, or direct buttons. Compare uses three independent clones of player.glb. Drag to orbit and use Pause to inspect the fit. Actions repeat for review.

## Runtime

Load player.glb once. Load pirate.glb, beekeeper.glb and luchador.glb as separate GLTFLoader results in that order. Import wardrobe from wear.mjs and clone the shared player using SkeletonUtils.clone. Call once per actor.

```js
const equip = wardrobe(playerScene, [pirate, beekeeper, luchador])
equip(0) // pirate
equip(1) // beekeeper
equip(2) // luchador
equip(3) // bare
```

The first two use HatMount with SpikeCovered at 1. The mask uses the exposed spike and binds to SourceDrop Body and Crest joints at runtime. Its GLB stores the resting shell in hat coordinates. Keep the supplied adapter to follow the eyes during tilts. Preserve alpha testing for the eye openings. Each accessory uses a single embedded 512×512 map. Isolate player tint and equipment materials if applying per-instance effects. Reuse each wardrobe. Dispose its unique mask geometry on retirement. Test multiplayer swapping, mirrored poses, and all class moves in the game before release.

## Authoring

Headgear.blend lays out three objects for editing. Clear lateral layout offsets before exporting individual objects. model.py generates geometry and paints local surface coordinates into the atlas using NumPy, SciPy and Pillow. source.py imports the resulting GLBs into Blender. build.py uses esbuild, Three.js, Chromium and Playwright for the portable viewer. Run node validate.cjs with gltf-validator and python test.py for validation. The player is the unchanged SourceDrop review GLB.
