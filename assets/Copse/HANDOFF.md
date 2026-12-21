# Copse • Bramble variations

Open Copse.html offline for the walkthrough and model inspector. Models.png compares each family with its original. Flat.png and Commons.png show the same settlement at two camera angles.

| Key | Near / middle / far triangles | Placement |
| --- | --- | --- |
| burrow | 772 / 328 / 160 | Low, wide cottage. Anchor a small group with its leaf hood facing the path. |
| loft | 1002 / 490 / 152 | Set the balcony and stem lantern above a lower roof at the back of a cluster. |
| fallen | 862 / 364 / 120 | Lay the sprouting nut along a bank at the edge of a settlement. |
| parasol | 522 / 218 / 90 | Use the side shoot to frame a tall open gap. |
| cascade | 482 / 170 / 90 | Turn the bent stem inward over a verge. Keep dew tips clear of jumps and hats. |
| fourleaf | 546 / 210 / 114 | Reserve the lime rosette for an occasional focal point. |

## Three.js

Keep Copse and Bramble as siblings. Load both GLBs once with GLTFLoader. Their source meshes overlap at the origin. Add only selected instances to the world.

```js
import {combine} from './Copse/combine.mjs'
const props = combine(brambleGLTF.scene, copseGLTF.scene)
const home = props.instance('burrow', 0)
scenery.add(home)
props.change(home, 'burrow', 1) // retain placement when changing detail
```

Follow Bramble/HANDOFF.md for scale, batching and LOD. Keep scenery visual only. Preserve existing collision and platform coordinates. Each variant uses a single opaque mesh per level with vertex colors. Both GLBs embed the same atlas for standalone use. The helper shares Bramble's material at runtime. Deduplicate the embedded image when packing both libraries for delivery. Keep the base material and shared geometry alive while instances use them.

## Rebuild

Copse.blend is an editable snapshot. Regeneration overwrites it. Edit generate.js for reproducible changes. From the extracted root install three@0.170.0, esbuild and gltf-validator with npm. Use Python with Playwright, Chromium at /usr/bin/chromium and Blender 4.3 on PATH.

```sh
cd Copse
PATH=../node_modules/.bin:$PATH bash build.sh
python test.py
```

The tests exercise the standalone scene. Profile the target client separately before setting final detail distances.
