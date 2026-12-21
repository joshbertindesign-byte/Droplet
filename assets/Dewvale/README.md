# Dewvale · a droplet-scale habitat test

Open Dewvale.html in a WebGL2 browser. Everything required to play is embedded in that file. The route takes approximately 14 seconds on Tour. Choose any of the three places or drag the travel bar to reposition. Press left/right or A/D to run, Space to jump and Down + Space to drop through a platform. Touch buttons work on coarse-pointer screens. Tour runs to the right from the current position. H hides and restores the controls. Tap the picture to restore them.

## What to look for

- Clover Commons. The acorn scales, shared light line and sloping dew conduit give the village a common material and a water source. The largest home sits nearest the action lane. Compare the acorn stem against the hat antennae.
- Sunmeadow. A gap in the plant clusters lets the sky and distant hedge show through. Compare the size of a daisy against the smaller daisy the player wears. Watch the difference in speed between the near blades, worker bees and distant foliage.
- Rootways. Only a fragment of a tree fits in view. The bark rises into an arch over the playable planks and the mushrooms collect against its foot.

## Scope

This is an isolated movement and art study. It uses the 960 × 540 game frame and aimPerspective from camera with 22° field of view, 15° angle and 90 units of front ground. Flat mode switches to orthographic projection and removes near cover. Player scale is 25, turn 0.49 radians. Movement uses gravity 1,800, jump height 125, speed 216 and a fixed 1/120 s substep. The slower guided run uses 175. Platforms have one-way tops. The path has no pits. This is a lightweight movement controller, separate from the game simulation. Worker bees hover as scale references. Combat, networking, door interactions, gathering and changing the water supply are outside this study. The four hats are cosmetic. The fixtures, painted cutouts and plant meshes are scene prototypes. Material sorting, shadow depth, alpha edges and mobile performance still need review before integrating a kit.

## Rebuilding

The source archive includes the scene with its relative dependencies. At the archive root install three@0.170.0 and esbuild with npm. Install Python Playwright and Chromium at /usr/bin/chromium. Run the following from Dewvale with node_modules/.bin on PATH.

    PATH=../node_modules/.bin:$PATH python build.py
    python film.py

The second command uses ffmpeg. It drives the tour at fixed time intervals for repeatable capture. The HTML has no runtime dependency on Python or Node. Output images are captured directly from WebGL.

The scene reuses Tarn, Regalia, Brook, Shoal, Reach, Sedge, Rill, Estuary and the game's camera projection. Paint and mesh generation for the acorns, clover, daisies, root, bracket of the gutter and mushroom colony live in render.js. The procedural seed is fixed. Existing textures were converted to WebP for the standalone build. The original asset libraries remain unchanged.
