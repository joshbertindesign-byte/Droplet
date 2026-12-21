# Bramble • Dewvale habitat kit

Open Bramble.html offline in a WebGL2 browser. Tour walks the route. Run with arrow keys, jump with Space and drop with Down + Space. Switch to flat view for the original orthographic framing. Pick an asset in the Walkthrough menu to inspect it in isolation. Drag to orbit and scroll to zoom. Change the finish or force a detail level. The model sheets normalize sizes for inspection. The route shows actual relative sizes.

## Runtime

Only Bramble.glb is required for the models. The library has 12 static assets with three detail levels each. Its 36 meshes share one double-sided opaque material with vertex colors and one embedded 1024 × 1024 sRGB texture. The loose PNG is an editing reference. Each asset uses one primitive. The shared texture occupies about 5.33 MiB in RGBA8 with mipmaps. The GLB loads all meshes upfront. Pick one level per placement. **Do not draw the library scene directly.** All nodes have identity transforms at a common origin.

Use GLTFLoader and the included place.mjs helper. In the game, register this library under its own name in src/render3d/models.ts. It is a prop library. Keep it out of automatic actor replacement. Use the existing scenery layers and one consistent depth transform.

```js
import {library, batch} from './place.mjs'
const kit = library(loaded.scene)
const home = kit.instance('acorn', 0)
home.position.set(297, 0, -178)
room.add(home)
kit.change(home, 'acorn', 1)
```

X increases right, +Y is up, +Z faces the viewer. One unit equals one game pixel at the playable plane. For a downward-positive map, negate the ground Y coordinate. The standalone route uses a 960 × 540 frame, a 22° lens at 15° and 90 units of ground in front of the player. Depth offsets below are already in the final scene space. Preserve gameplay anchors, jump height, monster timing, perch surfaces and collision. Decorations and water motion are visual only.

| Key | Origin and placement |
| --- | --- |
| acorn | Foot of shell. Front step reaches about +156 Z. Place behind the lane with door facing +Z. Keep lean modest. |
| clover | Stem foot. Leaf junction at (56,315,0). Rotate the whole plant to overlap adjacent canopies. |
| daisy | Stem foot. Flower center at (86,291,0). Vary tilt and scale in small clusters. |
| sedge | Ground at blade cluster. Useful at large scale behind flowers. |
| sprout | Ground at leaf fan. Use sparingly near the camera. Hide in flat mode if it covers players. |
| toadstool | Stalk foot. Vary scale along a root. White cap spots are painted. |
| root | Ground below passage. Example (2450,0,-300). The large root extends into the terrain and outside the shot. Bury the cut ends. |
| trailingVine | Upper attachment. Seat inside bark. Lower tip near (-9,-163,21). |
| lanterns | Left tie point. Right tie at (248,13,27). Example start (384,155,-132). |
| fork | Foot of the support for the water channel. Example (632,0,-105). Independent of perches. |
| gutter | Inlet at (508,260,-246) in the example. Outlet local (226,-67,154) sits above Brook's fountain. |
| dew | Center. Unit radius. Move the instance for a falling drop or leave it resting on a leaf. |

The wooden perches use the existing Reach kit at their original heights. They float freely. The walkthrough also references Sedge ground cover, Rill ground and sky, Brook fountain, Shoal worker bee, Tarn player and Regalia hats. These are separate dependencies for the preview only.

## Detail and verification

Suffixes _L0, _L1 and _L2 mean near, middle and far. Auto in the review uses fixed scenery bands at Z −330 and −690. The isolated inspector defaults to near. For other lenses tune transitions by projected size. Avoid changing LOD every frame around a threshold. The batch helper groups static instances by key, level and 700-unit X cell. Each placement takes a key, level and THREE.Matrix4 called matrix. Rebuild changed cells for dynamic LOD. Dispose the InstancedMesh buffers when retiring a cell. Keep shared geometry and texture alive for all users. A clone returned by instance shares material and geometry.

budget.csv compares triangle counts for one representative of each design with the corresponding Dewvale prototype geometry. A single sedge represents a meadow clump. Root includes the main arch and buttresses, separate from vines. The prototype support bindings are counted with fork and gutter. The totals exclude ground, shadows, cover, pre-existing kits, repeated placements and the removed perch supports. They measure geometry, not frame rate. Validate on target devices before deployment. Very thin leaves can narrow edge-on. Roots, stems and cut ends are intended to overlap terrain. This is a standalone review with simplified motion and no live game integration.

## Editing and rebuilding

Bramble.blend contains packed art and a collection per detail level. Only near is visible initially. Clear display translations before exporting. The generator builds the mesh surfaces, paints their UV regions, extends seams and exports the shared material. It uses the included Estuary facade and Rill bark references. See generate.js for the editable forms and paint, render.js for placement. Keep the kit at the same folder level as the other supplied dependencies.

Install three@0.170.0, esbuild and gltf-validator at the archive root. Install Python Playwright, Chromium at /usr/bin/chromium and Blender 4.3. From Bramble run

```sh
PATH=../node_modules/.bin:$PATH bash build.sh
node measure.cjs
python test.py
```

The build exports the GLB and texture, checks node IDs, primitive counts and budgets, packs Blender source and builds the offline viewer. The test checks controls, platform heights, outfits, flat view and inspection modes. The original Dewvale study is unchanged.
