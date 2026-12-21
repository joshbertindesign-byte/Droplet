# Slip · geometry-first prop study
See PLAN.md for the detail decisions. Compare.png shows original on left, revised on right at the same pixel scale.
Open Viewer.html offline in a WebGL2 browser. All three are enlarged independently. Scale.png shows the same pixel scale across props. Drag to orbit and use the material selector to check the unwrap. The checker is 32 by 32 squares per map. Muzzle.png shows the open bore. Foundry.blend contains all three with packed images. Use the Outliner to isolate each at the shared origin. The crate is visible initially.

## Runtime
One static mesh and one embedded 512px base color per GLB. Use sRGB and mipmapping. The GLBs use game pixels, Y up, Z toward camera. Crate and sack have base origins. The cannon faces +X and reaches x=56 at its muzzle. Preserve player aim, facing, charge scale, and recoil on its wrapper. Match the existing cannon ID. Crate and sack currently come from procedural builders. Register them in the revised model catalogue and add their IDs to NEEDS3D in src/render3d/views3d.ts before activating. Keep current collisions, loot logic and hand positions. Test against the pirate rig and check item occlusion in both cameras. These are standalone previews.

## Reproduction
Use Blender 4.3.2, Python with numpy, scipy, Pillow and Playwright, system Chromium, Three.js and esbuild on PATH. Run in this folder.

1. blender -b -t 3 -P forms.py -- bake
2. python stats.py
3. python paint.py
4. blender -b forms.blend -t 3 -P export.py
5. python build.py
6. python verify.py

forms.py builds mesh pieces, marks seams from initial UV islands, applies conformal unwrap, normalizes island scale, packs and bakes ambient occlusion in Cycles. The JSON intermediates carry per-triangle UVs and local material coordinates. paint.py rasterizes the triangle coordinates, evaluates procedural designs in object or component space, multiplies softened AO, dilates island colors and downsamples. Edit forms.py for parametric changes. Direct .blend edits require a new coordinate export before repainting. The AO files are intermediate masks already included in the color. The grain, handles on the sides of the crate, stitching, fasteners and inlays are texture details. No prior illustration sheet was sampled.

stats.py reports median, 90th percentile, 99th percentile and max directional stretch (ratio of singular values per triangle, one is ideal). The check measures anisotropy, not absolute texture density. The rasterizer also reports overlapping sample counts at 1024 square. Exact pixel comparisons vary with Cycles and UV packing.
