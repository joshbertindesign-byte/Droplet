# Dew engine • Droplet

Open DewLab.html locally in a WebGL2 browser. No server or login required. DewLab.mp4 shows all five tests. Select an asset, click a route or choose its number, and use Step to advance 1/30 second. Click the view again to clear isolation. Hide paths restores depth-tested water. Guides use X-ray visibility and do not affect the calculation. Use Top to see drainage and 2.5D to check the side read. Drag to orbit, scroll to zoom. Tilt rotates the object relative to gravity and recalculates the surface. Orbit leaves the route unchanged.

## What the demo measures

Bramble supplies clover_L0, acorn_L0 and toadstool_L0. Rill supplies the rock stack. Reach generates a 200 px wooden plank. The generator reads transformed triangles, including non-indexed geometry, without looking at asset names, UVs or vertex order. Open GLB accepts an embedded static prop up to 32 MB and 50,000 triangles. Use a single visible model without lights, skinning, morphs or GPU instancing. Local files stay in your browser. The importer centers the prop and normalizes its largest dimension to 220 px with a 32 px gap underneath for observation. Select a material manually.

Lime dots mark where beads grow. Aqua arrows trace downhill travel, gold dots mark release and dashed lines show the predicted vertical fall. Condensation changes the time to grow, adhesion changes slide and hang duration, gravity changes slide and fall timing, and radius sets the nominal visual size before material and individual variation. The presets are art direction values. Gravity is 650 game pixels per second squared at 1×. Size does not alter the centerline. Changing the path budget or seed restarts the phase distribution. The solver can return fewer routes than requested. It does not manufacture unsupported exits.

## Main agent implementation

Treat this as a client-side visual effect. Keep network state, shared map data, actor physics, roof collision and loot unchanged. Underleaf remains the environment reference. Replace its per-asset leaf-index logic for the adopted props. Avoid running both effects together.

1. Place DewLab beside Bramble, Rill, Reach and Underleaf under assets. Port engine.mjs to a typed module in src/render3d. It only needs Three.js. Keep effects.mjs on the browser side because it paints the masks with Canvas. Keep main.js, the viewer, controls, import/export and captures out of the game bundle.
2. Bake once on a static unmerged proxy with +Y up. At model load in models.ts, select one canonical model per prop, ideally the near solid mesh. Exclude invisible helpers, alpha cards, unrelated LODs, animated pieces and interior detail. Set userData.dew=false on each excluded mesh. Never bake an entire GLB library at its common origin. In depth.ts collect placement transforms while dressing the room, before merging or instancing the props. Reach planks need a cache key including width.
3. Bake offline or on a loading task. Mesh sampling and path selection are too expensive to run per frame. For reuse, remove world translation before baking. Key by mesh revision, tilt relative to gravity, scale, resolution, seed and material policy. A yaw about Y and translation can be applied to the baked paths. Recompute for a changed pitch, roll or nonuniform scale. Never rotate trajectories with the camera. Use actual game units, with downward-positive map Y negated once.
4. In scene3d.ts build the visible path list when room dressings change. Preserve the existing layers.ts and lod.ts placement rules. Choose stable subsets with an area and instance seed, independent of draw order. Keep paths on the same proxy through visual LOD changes. Start around 24–40 beads across activity, 12–20 across back and static glints on far. These are proposed budgets. Profile on touch hardware. The demo allocates 140 drop and 32 ring instances for 18 routes. For a larger pool allow up to three splash particles and one ring per active route, and enforce a cap.
5. Resolve landings using a downward query just outside the release lip against the rendered static environment. Account for actual deck depth, ledges, lower leaves and rocks. The demo only checks the sampled prop and the inspection floor. Retain the closest valid hit below the lip. Store landing Y, fall distance and the hit normal. Turn the ring to match that normal or suppress it on steep or dry surfaces. Suppress falls that would cross a wall or gameplay cue. The demo's horizontal ripple plane is a simplification.
6. Keep one simulation clock and a shared pair of instanced batches for the visible room. Update once using elapsed seconds before the active camera render. Depth-test against opaque meshes, disable depth writes and keep X-ray mode off. In perspective use the same world placement as the prop. In flat mode preserve the prop's draw order and overlay rules. Keep prompts, spikes, collectible glints and the player's eyes readable. On room changes recycle state and remove stale instances. Dispose of owned instance buffers, geometry and materials at shutdown. Keep shared textures alive until the last user releases them.

### Minimal prototype wiring

This example assumes the proxy already uses scene coordinates and the floor value is in those same units. For a room, flatten transformed paths into one budgeted pool and group simulation state by material. The example renderer accepts one material preset and at most 18 tested routes at a time.

```js
import { bake, spawn, simulate } from './engine.mjs'
import { effects } from './effects.mjs'

const surface = bake(proxy, { floor: groundY, resolution: 104 })
const paths = surface.generate(37, 8)
const states = spawn(paths, 37)
const settings = { gravity: 1, adhesion: 1, rate: 1, size: 4 }
const drawDew = effects(scene)
function updateDew(seconds, camera) {
  simulate(paths, states, settings, 'leaf', seconds)
  drawDew(camera, paths, states, settings, 'leaf', -1, false)
}
```

Save paths exports versioned JSON for all generated paths, including the asset presentation transform, settings and seed. The files paths0 through paths4 follow the five tabs in order. Use restore(json) to reconstruct points, cumulative distances and initial phase offsets. These paths are in the demo frame. To place them in a new scene, apply the inverse exported matrix followed by the live model matrix to each point, then update arc lengths and recast landings. For generated or imported models use the same original geometry frame as the exported model child. The saved phase is reproducible from the seed and starts from the initial arrangement, not the instant of export.

## Limitations and tests

The solver bins triangles in XZ and samples the highest Y at each grid point. A reverse flood finds open rims, the seeded walk favors downhill slopes and uses distance to escape flat patches. Surface paths are sampled approximations. Tight folds, holes, overlapping meshes, sheer walls, undersides and very thin details can produce misses. Solid triangles ignore transparency. Droplets do not merge, interact or track deforming surfaces. Bake a stripped proxy for difficult props. This demo targets dew exposed to overhead moisture.

Test a level and tilted plank, a two-sided leaf, a canopy above a lower leaf and a closed depression. Confirm all heights are non-increasing, paths do not change under camera motion, low LOD transitions do not teleport beads, and a step advances exactly once. Inspect at game scale with other effects present. Compare frame time and memory with dew disabled.

## Rebuild

Extract the whole package with sibling directories intact. From its parent directory install dependencies with `npm install --no-save three@0.170.0 esbuild@0.28.2`. Then run `cd DewLab` and `node build.mjs`. In the Droplet checkout use the repository's installed Three.js and install esbuild locally for the build script. The optional test.py and movie.py utilities use Python Playwright, Chromium at /usr/bin/chromium and, for the recording, ffmpeg with libx264. test.py also uses the Brook anvil as an unseen GLB.
