# After Rain • Droplet environment study

Open Spindrift.html in a WebGL2 browser. Drag to pan, choose a zone, adjust elevation, switch to flat view or pause. Toggle After rain to compare each composition with the dry treatment. AfterRain.mp4 samples Sunny Meadow, Dewdrop Village and Dripstone Depths. Map data comes from the Habitat study of main at 300471d. This viewer omits gameplay, NPCs and combat.

## Art direction

- Reserve continuous moving water for a source and an outlet you can see. The leaf gutter feeds the fountain. Let quiet stretches separate those landmarks.
- Give grass three states. Dry crests hold flowers. Damped ground is cooler, with fewer stalks. Saturated depressions get an irregular dark lip, a band of reflected sky, broken highlights and a ripple. At the edge, let the pool drain in one short sheet that separates into strands.
- Use broad color differences at gameplay scale. The same sky and cloud paintings have a blue glaze in the viewer. The ground is cooler and the painted leaves keep warm highlights. Keep the character and collectibles readable.
- Place droplets on downslopes. A bead gathers, accelerates, hangs on the lip, falls and breaks into tiny satellites. Offset cycles by source. A distant silhouette needs no beads. Avoid identical clocks.
- Still pools are intentionally thin. In a true side view the moving edge, suspended beads and falling strands carry the wet read.

## What is reusable

water.js creates the painted masks and pools in code. Drops and ripple rings each use one instanced draw. Ribbons merge into one mesh and pools batch by painted variant. This adds up to six draws per active garden. The water has no collider, server state or influence on traversal. No gameplay code, mesh files or sky paintings were overwritten.

routes.js contains local art placements around the camera stops in zones.js. X is relative to the stop, Y points up from the stop's ground, +Z faces the viewer. Convert these points to fixed world coordinates once per area. Keep zone elevation and area ID in the lookup. Never follow the player with the emitters. Choose actual landing surfaces for each route before integrating. The preview samples terrain height and uses authored offsets in several places. It does not solve intermediate collisions or simulate hydrology.

Current leaf paths use Bramble and Copse's indexed leaf grids. Before optimizing or reordering vertices, export stable crest, lip and landing coordinates as named paths per variant. Bake local paths for other assets too. Keep emitters stable across level changes. Orient pool patches with the actual surface, clip to its edges and use a short wet edge decal where the projection is too flat.

Use the existing game renderer and camera for integration. The standalone viewer caches scene color and depth for stationary shots, then renders the water against the stored depth. Skip this cache in a moving game. Share texture resources. Allocate one garden per visible scene or batch its visible sources together. Cap the effect counts before uploading instance matrices. This particular study allocates 384 beads and 128 ripple planes. Reduce those for mobile.

## Geometry check

The rainy treatment switches selected plants and acorns to their middle meshes and sparsifies ground cover. Three.js triangle counts at the default framing at 1.2 seconds include a single scene render plus the visible water pass. They exclude sky planes and the reviewer's full-screen copy. Dry counts here subtract the two-triangle copy from the viewer tally. Counts vary slightly as splashes appear.

| Study | Dry | After rain |
| --- | ---: | ---: |
| Sunny Meadow | 13,944 | 12,942 |
| Dewdrop Village | 16,733 | 15,323 |
| Bramble Ridge | 16,878 | 16,356 |
| Dripstone Depths | 16,412 | 16,192 |

These measurements cover geometry only. Profile transparency, fill rate and texture bandwidth on the target client before choosing production budgets.

## Rebuild

The archive contains the required sibling art files. Install three@0.170.0 and esbuild in the extracted parent folder. Use Python with Playwright and Chromium at /usr/bin/chromium. Run these commands inside Spindrift.

```sh
PATH=../node_modules/.bin:$PATH python build.py
python check.py
python movie.py
```

The last step requires ffmpeg with libx264. The HTML file itself runs offline without any of these dependencies.
