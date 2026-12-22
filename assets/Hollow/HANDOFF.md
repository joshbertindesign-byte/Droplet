# Hollow • Droplet monster burrows
Use in src/render3d/views3d.ts for VIEWS3D.burrow. Load the five files via GLTFLoader. All have a ground-center pivot, Y up, +Z toward the player camera. Use one cloned scene per burrow with independent morph weights, shared geometry and materials. Preserve the existing z=-140 input to depthOf and v.mound.x for shake. Keep the Pixi label, seal ring and brood threads. Hide only the old mound graphic once ready.

```js
const sealed = d.state === 'sealed'
const name = sealed ? 'Sealed' : (d.rare ? 'Rare' : '') + (d.state === 'open' ? 'Open' : 'Rumble')
const scale = d.rare && !sealed ? 1.35 : 1
```

Swap only when the name changes. Preserve the sealed fade through v.root.alpha, cloning its material before changing opacity. Rare color is embedded. Leave combat, timing and spawn positions unchanged.

The default GLB weights show the opening in front orthographic view. For each visible unsealed instance, call the following after camera and world transforms update, before rendering. Cache the mesh and reuse the vector.
```js
import {follow} from './drive.js'
const mesh = instance.getObjectByName(name)
const scratch = new THREE.Vector3()
// per frame
follow(mesh, camera, scratch)
```
Both signed morph weights move vertices vertically while keeping the footprint fixed. At elevation above about 29 degrees they return to zero. For a static overhead view set both weights to zero. Avoid baking these meshes into terrain cards. Viewer.html isolates states in an orthographic turntable. Run python3 build.py with Three.js, esbuild on PATH, Python Playwright and Chromium installed to regenerate.

## Ground contact

The outer two rings break up the ground edge. Five folded roots and eight loose pieces of crust reuse the existing painted atlas. Their camera morph offsets are zero so the opening can turn toward the camera independently. The rare versions have shorter roots to accommodate the 1.35× game scale.

Each model uses one material and one primitive. The rumbling variants use 326 triangles each, the open variants 362 each, and the sealed sprout 210. Inspect the four camera elevations in Front.png, Trail.png, High.png and Top.png. In game, check the opening during a spawn, follow the brood threads, then block the nest and check the seal ring and fade.
