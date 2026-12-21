# Mead · the keeper's hive
The beekeeper's hive, rebuilt the way Slip rebuilt the cannon. See PLAN.md for the detail decisions. Compare.png shows the original on the left and the revision on the right at the same pixel scale. Hives.png puts Tributary's hive between them.

Open Viewer.html offline in a WebGL2 browser. Drag to orbit, use the first selector to bring in the original, and the second to check clay, the unwrap and the wireframe. The checker is 32 by 32 squares per map. Angle.png is the study render. Turn.png, Clay.png, Wire.png and UV.png are the same four views. Door.png shows the opening from below, level and above. Scale.png puts it beside the keeper, a bee and the Slip props at one screen pixel per game pixel. Family.png is the same group under the game's lights and its default 22° lens at 15°. Sheet.png collects all of these. Apiary.blend holds the mesh with the packed image.

| | Motion prop | Tributary | Mead |
|---|---|---|---|
| Triangles | 1,680 | 196 | 609 |
| Vertices | 5,040 | 196 | 586 |
| Colour | vertex colour | one 256px map | one 512px map |
| Entrance | dark disc | painted | open recess |
| File | 178 KB | 126 KB | 391 KB |

Tributary's hive is the lighter of the two revisions. This one carries a 512px map, as the Slip props do, and spends its extra triangles on the stepped coils, the hat and the open doorway. Its file sits between the Slip crate and sack.

## Runtime
One static mesh and one embedded 512px base colour. Use sRGB and mipmapping. The GLB uses game pixels, Y up, Z toward camera, with the origin at the middle of the base. The straw body is 63 wide and 65 tall against the entity's 60 by 60. The doorstep reaches z=38.6. The doorway faces +Z, is centred on x=0, and is 12.6 wide and open from y=4.75 to y=17.9. Bees return to ten pixels above the base, which is inside it.

It is the same static prop as today: no yaw, no parts, no animation. HANDOFF.md has the steps for main. Tributary also carries a `hive`, and the handoff gives this one precedence. `hive` is already in NEEDS3D in src/render3d/views3d.ts. Keep `z: -110` and the current collision and beekeeper logic. This is a standalone preview and has not been run in the game. No game files were changed.

The back is plain straw, hoop and hat. The daisy is a single cupped fan. The material is double-sided so its back shows too. It narrows when seen along the brim.

## Reproduction
Use Blender 4.3.2, Python with numpy, scipy, Pillow and Playwright, system Chromium, Three.js 0.170, esbuild and gltf-validator on PATH and NODE_PATH. Run in this folder. build.py reads the original hive, Tributary's hive, the keeper, a bee and the Slip props for its comparisons. It looks one folder up, so it works as assets/Mead. Elsewhere set ASSETS to the assets folder.

1. blender -b -t 3 -P forms.py -- bake
2. python stats.py
3. python paint.py
4. blender -b forms.blend -t 3 -P export.py
5. python build.py
6. node validate.cjs
7. python verify.py
8. python sheet.py

forms.py turns each part from a profile on twelve sides, lofts the doorway, and writes dimensions once. Straight bands get exact strip UVs. The crown, tuft and plinth sides are unwrapped by Blender. Islands that only face away from the game camera get three quarters of the texel density. Hidden faces get a fifth. It then packs, bakes ambient occlusion in Cycles and writes hive.json, which carries those dimensions and, per triangle, UVs and local paint coordinates. paint.py rasterizes the triangles at 1024, evaluates the paint in part space, multiplies softened AO tinted toward plum, dilates the islands and downsamples. Edit forms.py for parametric changes and bake again. Direct .blend edits need a new coordinate export before repainting. hive-ao.png is an intermediate mask already included in the colour. Straw strands, cane stitches, plaited rounds, ribbon, hoop, studs, planks, frame blocks, keystone, honeycomb and honey are texture details. No prior illustration sheet was sampled.

stats.py reports directional stretch as Slip does, and adds texel density by part and map fill. `blender -b -P forms.py -- clay` skips the bake for a quick look at the shape.

## Checks
- validate.cjs: 0 errors, 0 warnings, 0 hints. One mesh, one primitive, one material, one image.
- stats.py: stretch median 1.15, 90th 1.43, 99th 1.63, max 2.21. Everything above 1.55 is in the top-knot, which is five pixels wide in game. Median density is 3.5 texels per game pixel. 61% of the map is in use.
- paint.py: 253 of 1,048,576 texels are covered twice.
- verify.py: the viewer loads every model and material mode without a page error.
