# Grove • Droplet
Use Rainwood, RibbonWillow and SpringCedar with suffixes _LOD0.glb through _LOD2.glb. Local origin at root, Y up, one game pixel per unit. Heights roughly 220–270. Place as scenery with varied yaw. Keep roots inside the supporting bank. The viewer isolates assets under orthographic projection.

For src/render3d/depth.ts supply templates through the loader in models.ts. Choose species once per seeded placement. Call groveInstance([near.scene, middle.scene, far.scene]) from lod.js, place its root and call update(projectedHeightInCSSPixels, elevationInDegrees) when the view changes. Levels share geometry and materials across instances. The helper includes hysteresis. For large fixed rows load just the required level and batch per species and material. Leave simulation unchanged.

LOD0 and LOD1 use two meshes, Wood and Foliage. Preserve the curved panel orientations, vertex colors, alpha cutoff and double-sided leaf material. Skip the original Rainwood per-card orientation code. These trees are static. For wind displace Foliage tips gently in a vertex shader. LOD2 uses two crossed cutouts baked from distinct views, one draw. Reserve it for small distant placements in haze. Favor LOD1 at steep angles or during close inspection. Changes of level are hard swaps.

Viewer.html runs locally with WebGL2. Rebuild via python3 build.py with Three.js 0.170, esbuild on PATH, Python Playwright, Chromium at /usr/bin/chromium and ffmpeg.
