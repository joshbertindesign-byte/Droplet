# Mantle • Bat Matriarch

Open Viewer.html offline. Select All for a comparison with Shoal or Matriarch for the nine clips. Drag to rotate. Silhouette, Clay, Wireframe and UV grid show the same model. The viewer repeats actions for inspection. Front.png compares normalized sizes. SmallFront.png uses one pixel per unit at boss scale 4 and standard bat scale 1 before camera zoom and entity-specific scaling.

## Integration

Only boss.glb is required at runtime. In src/render3d/models.ts assign the imported URL to URLS.boss after the existing registrations. Check hosted overrides. Keep motions.json, clone the full scene per actor and animate the rigid Body, WingL and WingR hierarchy via the existing mixer. One embedded 512 px color atlas serves the three moving meshes. Keep wing surfaces double-sided.

Preserve BossView3D placement and facing in src/render3d/views3d.ts. The origin is the body center. Keep the existing 56-unit offset and scale multiplier 4. The Eddy boulder in the preview is separate, parented alongside the rig at (0, -15.5, 10) and scaled by 0.25 only during CarryRock. Keep the existing DropRock transition and wind-up flash. Check both facing directions, steep camera angles, release timing and ground clearance during Down in game. Only standalone tests have run.

## Authoring

The high arched wings, gold hooks, cheek ruff and split crown outline carry the silhouette. The scallops, mask, slit pupils and forehead diamond repeat the Shoal family shapes. Membrane ribs, jewel patterns and eyebrows are paint. The wings use fixed curved sheets.

Mantle.blend contains editable mesh parts, packed paint and muted NLA tracks. Enable the same action on each animated node to inspect it. The hidden source mesh stores vertex groups. To rebuild, copy the original assets/droplet-models/Enemies/boss.glb to rigs/boss.glb. Keep sibling Shoal and Eddy folders for preview imports. Run blender -b -t 3 -P forms.py -- bake then bash make.sh with Blender 4.3, Python, NumPy, SciPy, Pillow, Chromium, Playwright, Three.js and esbuild. Run node validate.cjs with gltf-validator and python verify.py.
