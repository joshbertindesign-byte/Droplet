# Reach • one-way ledges

Use map.ledges. Skip roof (drawn by its building). Undefined style and = runs use plank. island uses the meadow pieces. Preserve all simulation widths, one-way collision and drop-through logic.

## Runtime option
Place platform.js and atlas.png alongside your Three.js source. Use the existing Three module and a Vite image URL.

```js
import {platforms} from './platform.js'
import url from './atlas.png'
const kit = platforms(await new THREE.TextureLoader().loadAsync(url))
for (const p of map.ledges) {
  if (p.style === 'roof') continue
  const mesh = kit.run(p.w, p.style)
  mesh.position.set(p.x, -p.y, 0)
  room.add(mesh)
}
```

One material and one draw per assembled span. Cache by style and width or merge by room. Release generated geometry at room teardown and retain the shared texture/material while other rooms use it. Never add this geometry to the terrain bake. In src/basin/ground.js suppress the existing ledge loop for converted rooms in both baked and live terrain paths, invalidate old cards and leave solid terrain unchanged. In src/render3d/scene3d.ts mount the ledge group at the activity plane. Do not apply CAMERA.front. Test jumping up through a ledge, walking off either end and dropping through. Check player occlusion from below. Viewer uses camera.ts from the camera branch, with isolated platform samples.

## GLB option
Each file spans x=0..40, y=0 at walking height, +Z toward camera. End bands rise 0.35 px. Use Solo alone. Otherwise assemble Left, zero or more Middle, Right at x=40*i. The open internal faces are intentional. Alternate islandMiddleB and islandMiddleC for rock depth variation. For custom spans choose n=max(1,round(w/40)), then scale the assembled parent in X by w/(40*n). All modules share the same atlas artwork, so reuse one material after loading. Use only one runtime option.

Rebuild with Three.js 0.170, esbuild on PATH, Python Playwright and Chromium at /usr/bin/chromium via python3 build.py. Viewer.html runs offline in WebGL2.
