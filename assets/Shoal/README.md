# Shoal • Droplet animated enemy studies

Open Viewer.html and select an actor to see its clips. Game plays Walk and Hover. Clip previews repeat even for one-shot actions. The composition normalizes model sizes. Scale.png approximates one pixel per game unit at baseline size. Camera zoom, mirrors, combat effects and hitboxes remain game responsibilities.

## Integration

Use the five top-level GLBs only. Register the plain file stems after REVISED in src/render3d/models.ts. Preserve motions.json and the current Rig mixer, scene cloning and placement groups. Each model uses rigid animated nodes sharing a single embedded 512 px color atlas per actor. All 48 clip names and durations match the original files. Keep simulation timing independent.

* In BeeView3D.sync in src/render3d/views3d.ts change the yaw target from (attacking ? BEE_PROFILE : 0) to (attacking ? 1.28 : 0.99). Initialize inner.rotation.y to 0.99 after super('bee'). Keep the existing signed X scale, attack pitch, interpolation and Sting handling. The GLB is authored +Z forward. Resting yaw is applied by the viewer and must also be applied by the game. Verify left and right hover, pickup, throw and platform turns.
* Preserve brute scale 1.5 and yaw 0.67. Test Lift and Hurl with the held actor, foot contact and wall clearance.
* Preserve swift then brood then bat selection. Viewer adds a slight 0.16 rad yaw to the bats. Leave default game yaw at zero for symmetric wings. Check Hang to Unfold and downward Swoop from steep cameras. The Matriarch remains separate.

## Authoring

Shoal.blend opens with the bee visible. Unhide one actor prefix at a time and enable its matching muted NLA tracks to inspect clips. The hidden unsplit originals hold mesh groups. For rebuilding, copy the five original GLBs from assets/droplet-models/Enemies at camera 2898593 to rigs/ as motion sources. Run blender -b -t 4 -P forms.py -- bake and then bash make.sh with Blender 4.3, Python NumPy, Pillow, SciPy, Playwright, Chromium, Three.js and esbuild. Run node validate.cjs with gltf-validator and python verify.py for viewer checks.

Only standalone tests have been performed.
