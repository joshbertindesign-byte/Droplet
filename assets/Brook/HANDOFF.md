# Brook — near village fixtures

Open Viewer.html offline with WebGL2. Space toggles the original Estuary near model. Drag to turn, scroll to zoom. Game scale uses one CSS pixel per authored unit at the default zoom. Pair.png and Scale.png show originals above the replacements. These are isolated orthographic previews.

| Asset | GLB and root name | Triangles |
|---|---|---:|
| Anvil | bench | 316 |
| Open stone arch | door | 421 |
| Watchtower | tower | 284 |
| Fountain | fountain | 248 |

Each standalone GLB contains one primitive and one sRGB 1024² base color map. Load once by name, use the named node instead of its Estuary LOD0 counterpart, and preserve the existing placement, collisions and interaction state. No vertex tint required. Keep double-sided rendering and alpha test 0.4 for tower and fountain. Keep depth writes on and blending off. Use mipmaps with anisotropy. The four separate maps cost about 21 MiB together in RGBA8 with mipmaps. The loose PNGs are for editing only.

All silhouettes and pivots follow Estuary. Two existing waterfall sheets lean closer to the upper bowl. Water and ladder cutouts are stationary, so they narrow edge-on. The sealed gate and LOD1/2 are unchanged. Check transitions before shipping. No runtime changes included.

Brook.blend has packed textures. Its spacing is for inspection only. Use the GLBs for native transforms. To regenerate, place this folder beside Estuary containing Estuary_LOD0.glb from the original fixture set. The paint masks depend on that mesh ordering. Run python paint.py with numpy, scipy and Pillow, node validate.cjs with gltf-validator, then blender -b -P source.py. To rebuild the viewer use python build.py with Playwright, Chromium at /usr/bin/chromium, three and esbuild on PATH. Viewer embeds the original comparison library.
