# Arena pennants

The meadow, ridge and cave views use the game's arena test starts. Review.png shows the reloaded GLB from the front, at an oblique angle, and mirrored from above. Paint.png is the working atlas rendered by model.js.

Each flag has 171 triangles in one double-sided mesh, one material and one 512 × 256 sRGB atlas. Its ground pivot is at the reed foot, with +Y up and +X pointing into the arena. The amber seed reaches 75 world pixels. Two relative position morphs form a travelling ripple along the tapered cloth. The pole, lashings and leaf folds remain rigid. No simulation state drives the wind.

Run `node assets/Pennon/build.mjs` from the repository root with Three.js, Playwright and Chromium available. The generator exports pennon.glb and reloads it before rendering the review. Keep the mesh name Pennon and the order of the two morphs.

The loader registers Pennon.pennon. ArenaFlags shares its geometry and material among 18 placements. The border line and name use the same placements. At a solid wall the artwork sits 18 px inside the arena to clear the rock face. Gameplay still uses the exact region bounds. Check both edges at `?test=meadow`, `?test=ridge` and `?test=echo`, including the entry announcement and the stationary label after it clears.
