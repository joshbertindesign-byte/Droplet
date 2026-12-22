# Stag beetle and bark sheet

Run `python3 assets/Stag/build.py` with Python 3.10+, NumPy and Pillow. Keep the original Tarn GLBs as source files. The generator replaces mesh and texture buffers while keeping Tarn’s node order, pivots and all 12 animation clips. Wings follow the cape joint and the forked horns follow the plume joint.

| Model | Triangles | Meshes | Materials | Embedded PNG |
| --- | ---: | ---: | ---: | --- |
| shieldbearer | 184 | 8 | 1 | 512 × 512 |
| shield | 8 | 1 | 1 | 256 × 512 |

Only the head and abdomen have closed volumes. The atlas supplies the eyes, shell rim, segmented belly and wing spots. The limbs, wings, antennae and horns are double-sided cutouts. A shallow fold gives the broader cutouts a side profile. Four joined quads form the bark sheet. Its grain, chips, moss and exposed rim are all painted. Both materials use alpha masking at 0.45.

The replacement glob in `src/render3d/models.ts` excludes Tarn’s two originals. The beetle stands at the foot origin and the sheet pivots at its centre, 33 units above ground when planted. Keep the sheet independent so a player can steal and throw it.

[Review](Review.png) shows Idle, Guard, the bark face and Walk from behind in a standalone Three.js scene. In game, approach a shieldbearer from both sides, watch the sheet plant, knock it flat with a charged cannonball and check retrieval.
