# Eddy • Droplet medium-priority review

Open Viewer.html offline. Drag to orbit, inspect the clay, checker and wireframe modes, or choose a motion to isolate the fallen droplet. All clips replay for inspection. Angle.png normalizes each object for comparison. Scale.png and SmallFront/SmallSide show one pixel per world unit with representative radii, before in-game zoom, alpha, effects and entity transforms.

## Handoff for main and camera

Based on main 3c98a9c. Check both branches’ asset registries before replacing matching IDs. Register each GLB under its basename. Keep Y up, +Z front, existing world units, collision, spin and network state. Each model has one material and an embedded 256 px color map. Cache by ID and clone per instance. Check counts.json for budgets.

* In src/render3d/views3d.ts use the same selector for VIEWS3D.ball and NEEDS3D.ball (return a one-element array for prefetch). Use d.grape ? 'grape' : d.spikes ? 'spiked' : d.hot ? 'hot' : d.shadow ? 'shadow' : 'ball'. Hot and shadow are optional new skins. Keep both independent effect flags, including shadow opacity and existing glow precedence. Keep y minus d.r, scale d.r / 19 and negative spin. Spikes extend to 28 visually. Grape uses radius 8 at spawn.
* boulder uses a centered 19-unit reference radius. Keep the rock offset and check the boss copy separately.
* pickup0, pickup1, pickup2 use bottom origins and silver, blue, violet in data.k order. token is the Bat Matriarch summon diamond, centered at y minus 18.
* corpse uses a floor pivot. Keep ZombieView3D size, lean and squash on the parent. The mesh node has transform clips, no skeleton. Retain motions.json. Defeat plays once over 0.58 s, Thrown loops over 0.56 s airborne. Held loops over 0.46 s and is available if the renderer selects it. Blender opens with corpse visible. Unhide individual objects in the Outliner for isolated edits. Select actions in the Action Editor.
* Smoke test both camera modes at front, oblique and steep elevations. Fire mixed shots, inspect first spawn and verify spin, throw a defeated enemy and check its landing, collect each ingredient and inspect the token and boss rock. This package has only been tested standalone.

## Geometry-first decisions

At gameplay size, reserve geometry for changes to the outline, depth or moving parts. The spiked shot gets actual teeth, the boulder has an irregular hull, the token has stepped bevels and the fallen droplet has a bent tip and two resting hands. Brass bands and rivets, flames, crescent, stone seams, moss, jewel inlay, pickup glints and facial marks live in the paint. No camera-facing layers.

## Rebuild

Run blender -b -t 3 -P forms.py -- bake followed by bash make.sh with Blender 4.3, Python with NumPy, SciPy, Pillow and Playwright, /usr/bin/chromium, Three.js and esbuild on PATH. The scripts regenerate intermediate UV records and AO locally. Paint samples mesh positions per UV triangle, then adds AO and edge padding. UV.txt reports median, 90th, 99th and maximum local stretch ratios. Run python stats.py, node validate.cjs (requires gltf-validator), python clips.py and python verify.py to repeat checks.
