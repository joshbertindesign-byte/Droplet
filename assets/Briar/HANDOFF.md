# Droplet wall spikes

Briar.glb is the organic thorn. Frost.glb is the stone variant. Each asset includes two spikes on one exposed vertical side of a 40 px tile. Y up, +X outward, origin at the side midpoint. The preview backing block is illustrative and excluded from the GLBs. Maintain a wall behind the sockets. The viewer and GIF use the same geometry as the exports.

Use the existing tile scan and material lookup in src/render/scene.ts Spikes. For each non-solid neighbor on the left or right, clone the corresponding GLTFLoader result once. Place in the Three.js world in src/render3d/scene3d.ts. For a tile at c,r with side -1 or +1:

```js
import {bind} from './drive.js'
const model = (thorn ? briar : frost).scene.clone(true)
model.position.set((c + (side > 0 ? 1 : 0))*TS, -(r+.5)*TS, 0)
model.rotation.y = side < 0 ? Math.PI : 0
scene.add(model)
const update = bind(model, !thorn)
// Each frame use spikeOut and spikeWarning from src/game/spikes.ts
update(spikeOut(c,r,w.time), spikeWarning(c,r,w.time), w.time)
```

Keep the spikes on the activity plane. Check occlusion by the near cliff at high camera angles and cut a recess if necessary. Keep the existing Pixi fallback until assets are ready. Skip the corresponding Pixi drawing once active. Recheck sides on map edits and dispose cloned Signal and Blades materials when retiring an instance. Share geometry and textures.

Cycle is a standalone six-second geometry clip starting at the beginning of extension. The exported rest pose is fully extended. Use drive.js alone in gameplay for phase, tint and flashing rings. Don't run the clip concurrently. The original player damage threshold is strictly above 0.7 and the simulation checks wall contact, not the visible point. Leave combat and collisions unchanged.

Rebuild with Three.js 0.170, esbuild on PATH, Python Playwright, Chromium at /usr/bin/chromium and ffmpeg via python3 build.py.
