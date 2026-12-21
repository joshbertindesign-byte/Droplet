# Tributary • Droplet high-priority art trial

Open Viewer.html locally. Choose an object, drag to orbit or use Spin. Paint, clay, UV checker and wireframe use the same geometry. Angle.png is enlarged by object. Scale.png, SmallFront.png and SmallSide.png use one pixel per game unit. Actual camera zoom and device scaling vary.

## Runtime map

All models use game units, Y up, front +Z, one primitive per asset and one packed 256×256 color map. Preserve the existing transform, tint, animation and simulation code. These are static review models. No game files were changed.

| Asset IDs | Placement and hookup |
| --- | --- |
| key0, key1, key2 | Wood, silver and gold in tier order. Center pivot. Keep existing rotation and keyring UI. |
| attachment, hat, equipment | Grounded category drops for the three ItemType values. The hat is a pickup symbol, not a wearable. |
| crystal, heart, feather | Center pivots for Echo Crystal, Dripstone Heart and Roost Feather. Use the current held and dropped z ordering. Avoid turning feather fully edge-on. |
| hive | Bottom center. The revised hive should override the motion prop when registered. The entrance is painted on the forward side. |
| cryst | Floor crystal group. Keep this ID distinct from crystal. |
| stal | Hangs down from the ceiling at y=0, matching existing authored cave decor. |
| stalagmite | Upward version for floor dressing, a new visual ID. |

For integration on main, register the GLBs with src/render3d/models.ts or copy approved files to assets/droplet-models/Props. Register key, relic, item and cave decor dependencies in NEEDS3D in views3d.ts before using the GLB paths. Hive already has a dependency. The background scenery helper in depth.ts calls village directly. Supply loaded templates there too and clear its cache on replacement. Use stalagmite in floor rows and reserve stal for ceilings. Check collision alignment, camera angles and carried relics before rollout.

## Authoring
Tributary.blend packs the textures. Isolate each mesh in the Outliner, as all have their game origins at zero. The hive is visible initially. For reproducible changes edit forms.py and paint.py. Materials are generated in local space, rasterized into the unwrapped triangles, shaded with baked occlusion and padded. UV and AO images are authoring aids only.

Use Blender 4.3, Python with numpy, scipy, Pillow, Playwright and Chromium at /usr/bin/chromium. Install Three.js, gltf-validator and esbuild locally and add node_modules/.bin to PATH. From this directory run the following.

```sh
blender -b -t 3 -P forms.py -- bake
python paint.py
blender -b forms.blend -t 3 -P export.py
python build.py
node validate.cjs
python verify.py
```
