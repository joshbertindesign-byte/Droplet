# Estuary · Droplet village
Review build. All 21 fixtures in each library share an origin. Extract by node name. Never add the whole library to a room. Viewer.html embeds the generator and art, with normalized display sizes. The GLBs use game pixels with Y up and +Z front. counts.json gives triangles per instance in near, middle, far order. Each mesh has one primitive. Preserve double-sided alpha cutouts and vertex colors.

## Integration
Load each library once via Three GLTFLoader. Use the included lod.js helper.

```js
import { createFixture } from './lod.js'
const scenes = await Promise.all([0,1,2].map(async i =>
  (await loader.loadAsync('Estuary_LOD'+i+'.glb')).scene))
const fixture = createFixture(scenes,'house2',false)
fixture.root.position.set(x+width/2,-y,depth)
fixture.root.scale.x = width/200
room.add(fixture.root)
fixture.update(projectedSizeInCSSPixels, elevationDegrees, yawRadians)
```

Call update on camera changes. Pass true to createFixture only for distant scenery. The far card stays fixed at +Z. Avoid it for side views. Some small props reuse the same silhouette and triangle count at middle distance. Near and middle models favor the side-scrolling camera. Rear views can show repeated front artwork. Water, foliage and fire are static. Remove any flower camera-facing code. The spout is a single fixed sheet.

- Preserve decorStill selection and depth in views3d.ts. Use widths 200, 180, 210 for house, house2, house3 with the same y=116 roof landing. The blue house mirrors the green layout. Keep collisions independent of trim.
- Select tent or tent2 as before. Preserve bank, altar, bench and pedestal prompts. Keep lamp, tower, flag, fountain and fire effects on separate parent transforms. Keep rubble placement.
- Center sign text at local (0,68) and post labels around (13,77) and (-7,49). The post has two arrows. If three labels are required, use a separate overlay for the third. Check player occlusion and font size in game.
- Swap door and sealed on state changes. Use cavedoor for cave decor. The separate gate tile is 40 square, bottom centered at (c*TS+20, -(r+1)*TS, z). Preserve map invalidation, flags and collision. Hide old graphics when replacing.
- Test gameplay, side angles, camera transitions and mobile performance before merging. Standalone review only.

## Rebuild
Install three, esbuild and gltf-validator locally, Python Playwright and system Chromium at /usr/bin/chromium. Put node_modules/.bin on PATH. Run python build.py, node validate.cjs and python test.py.
