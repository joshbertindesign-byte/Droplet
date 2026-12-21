# Rill • camera branch integration

Reference revision 1080a73. Standalone art study, two screens wide. The room layout is illustrative. The viewer uses the branch's aimPerspective and Sky3D with existing Lucha, barrel and silver chest for scale. It does not simulate gameplay. Keep the live branch versions of camera.ts, sky3d.ts and the prop/rig files. Do not copy the preview app into the game.

## Terrain
Use world.js and tree.js together in src/basin/rill with land.png (terrain atlas), bark.png and atlas.png (leaf cutouts). Import image URLs via Vite. Once at startup:

```js
import {kit} from './world.js'
import land from './land.png'
import bark from './bark.png'
import leaves from './atlas.png'
const art = kit(await Promise.all([land,bark,leaves].map(url => new THREE.TextureLoader().loadAsync(url))))
```

In src/render3d/depth.ts reuse the column runs of frontGround. For each exposed rectangular solid with world-pixel bounds and top material:

```js
const back = kind === 'dirt' ? 700 : kind === 'stone' ? 300 : 200
const m = art.ground(x1-x0, bottom-top, CAMERA.front, back, kind, x0)
m.position.set(x0,-top,0)
roomGroup.add(m)
```

X right, Y up, Z toward viewer. Local origin is the left end of the walking surface. The top spans -back through +front. Set kind to cave for cave tint. Short suspended shelves use back 60–90 and front capped at 40. Keep one-way ledges distinct and use thinner profiles to match their collision. Top at z=0 must stay registered to the simulation. Generate the full exposed run together. Avoid stacking duplicate end caps at adjacent solids by omitting shared faces or splitting partially exposed edges. For production, merge static chunks by material and share textures. Rebuild affected chunks on map.version or depth-setting changes, disposing obsolete geometry only. Never scale the finished mesh to change depth. Mirrored UV repeats use world units.

In scene3d.ts gate the new solids behind perspective and a rollout flag. Suppress corresponding solid cards, live solid fallback, frontGround boxes and dressRoom deck for converted runs. Keep unconverted tiles, one-way platforms, cave art and orthographic mode intact. terrain.ts currently bakes whole blocks, so filter before baking or convert complete rooms and separate the ledges. Keep simulation, hit tests and Pixi overlay unchanged.

## Scenery
Use art.tree, art.shrub, art.bank and art.stack as templates. Clone or instance at (x,-surfaceY,z). Rock bottoms intentionally sink into soil. Clamp placements to the actual support depth after applying scenery spread, including the footprint. Give distant rows a separate supporting bank and fog. Keep large plants behind the path. Use sparse shrubs at scale 0.12–0.37 just inside the front lip when front exceeds 38.

Alternatively import RainwoodDepth, Fern, Shore and Needle GLBs via models.ts. The four terrain GLBs are fixed examples for inspection or fixed spans. Meadow is 320×200, Slate 240×120 and Cavern 240×160 with front 90. Shelf is 160×40 with front 35 and back 60. All embed maps. Avoid loading both source textures and duplicate embedded examples.

In views3d.ts adapt rainwoodTemplate to use RainwoodDepth. Preserve both Bark and Canopy as opaque meshes. Merge only userData.billboard leaf cards after applying their local transforms. Keep the wind shader and alpha cutout. The tilted fans are intentional, so avoid forcibly facing them all forward. The standalone viewer shows the resting pose. Batch Fern cards similarly. Share buffers across instances.

## Verification
Start with 22° lens, 15° elevation, 90 px front, 1.2× scenery depth. Check high and negative angles, edge-on shelves, path contact, depth extremes, digging, transitions, jumps, chest carry and aim overlay. Verify draw calls on a phone. This package has not been tested inside a running game.

For a local rebuild use Three.js 0.170, esbuild on PATH, Python Playwright and Chromium at /usr/bin/chromium. Run python3 build.py in this folder. Viewer.html works offline with WebGL2.
