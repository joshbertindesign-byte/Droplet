# Underleaf • Canopy and village handoff

Review build based on Droplet main at 786c45e. Open Underleaf.html offline in a WebGL2 browser. Drag the scene to pan. Switch zones, pause water, change elevation or switch to flat view. Expand the model inspector below the scene to see every managed model's placement, detail plane and active level. Underleaf.mp4 is a 30 fps sample of the meadow, village and Dripstone Depths.

## Remove house traversal in the game

**House roofs are scenery. Players must pass through them and can never land on them.** This change applies in both camera modes. The preview omits the roof ledges. It has no simulation. The following game changes remain for the integrating agent.

1. In src/content/overworld.ts remove the three ledges with style `roof` at y 1244. Their x and width pairs are 1640/200, 1960/180 and 2300/210. Keep all three decor records at y 1360 and preserve all unrelated planks, islands and grid cells. Do this in shared content so server and clients agree. Remove any regeneration rule that recreates the ledges from house bounds.
2. In src/render3d/views3d.ts remove the house-specific `standable` branch in decorStill. Keep the center x + width/2. Retire the roof placement override and ROOF.z writer if no other caller needs them. In scene3d.ts remove the ROOF import and the per-view roof offset and interpolation. Keep normal layer depth. Check the flat renderer, level checks and tests for assumptions about standing on roofs. Update the exception documented in layers.ts.
3. Verify a jump from above falls through every former roof onto real terrain at the left edge, center and right edge. Verify NPCs, enemies and thrown props behave consistently and the camera never moves an actor behind the house. Run shared map reachability and multiplayer checks. Keep the door at x 2575 and its existing quest state. No new interactions on painted façades.

## Restore original models

Use Bramble and Copse as sibling GLB libraries through Copse/combine.mjs. Each library contains overlapping source meshes. Instantiate one level per asset. Use uniform scale around the ground pivot. Remove the preview planks, roof compression and any floating channel, rope or extra awning. The loft lamp is modeled into the bent stem. The basin stands independently on the props layer.

| House x | Model | Center x | Scale | Yaw radians | Layer |
| --- | --- | ---: | ---: | ---: | --- |
| 1640 | loft | 1740 | .86 | .18 | scenery |
| 1960 | burrow | 2050 | .87 | .065 | scenery |
| 2300 | fallen | 2405 | .72 | −.15 | scenery |
| Additional background | acorn | 1883 | .64 | −.17 | back |

The Copse key burrow means the wide acorn house in this library. Keep the game's separate monster burrow system intact.

## Depth and detail

Use the game's existing src/render3d/layers.ts and lod.ts. Copies are included to make the study reproducible. Never overwrite upstream engine files from this package. Call layerOf on a map object and depthOnLayer with the live scenery spread. Preserve authored overrides, interaction and label permissions, and flatZ ordering. The study uses spread 1 and an orthographic camera for its flat preview.

| Detail plane | Placement layers and depth behind play | Detail selection |
| --- | --- | --- |
| activity | play 0, path 40, props 80, scenery 190 | Near or middle. Houses remain scenery even though this detail plane is named activity. |
| back | back 505 | Middle, or far for small silhouettes |
| far | far 1350 | Far until the camera angle requires middle |

Apply chooseLevel using projected CSS width for houses and village pieces or height for vegetation. Feed the previous level back into the selector to preserve hysteresis and touch behavior. The viewer uses the game thresholds on Bramble, Copse and applicable Estuary pieces. The single-mesh Brook fixtures, player and terrain keep their own render paths. Only the two activity levels are loaded for Estuary as those fixtures never enter the rear rows in this map. Single-view source meshes are outside the inspector.

## Painted canopy and water

Use canopy.png as the main outdoor backdrop. The small sky openings are painted into the layer. Keep the cave painting underground. The viewer draws the canopy at 1170 by 605 behind a 960 by 540 frame, with 12 percent horizontal counter-motion. It blends the rear terrain toward that same image at matching screen coordinates. For continuous travel use a mirrored repeat or crossfade between authored panels. Do not stretch this single panel over the entire game world.

Water is cosmetic. Use small inset pool shapes and a few drops following the leaf crease or underside of an island. Each drop eases into the tip, accelerates down and triggers a fading ring. The Brook fountain retains its existing static painted jets. There are no free-floating waterfall strips. Translate the local pool anchors in routes.js to fixed area coordinates, clip them to the actual ground and check drop endpoints against intervening surfaces. The prototype uses sampled ground heights and GLB vertex paths. Bake stable paths per asset before changing vertex order. Avoid globally synchronized drips.

The standalone viewer caches color and depth while the camera is still. Integrate the transparent effects in the normal moving scene. Measure frame time on device. The fixed-rate recording does not measure real-time performance.

## Rebuild

The archive includes sibling art dependencies. Install three@0.170.0 and esbuild in the extracted root. Use Python Playwright, Chromium at /usr/bin/chromium and ffmpeg with libx264. From Underleaf run

```sh
PATH=../node_modules/.bin:$PATH python build.py
python check.py
python movie.py
```

The numbered JPEGs show all zones in map order, 00 through 12. The study is a visual review. It does not run the game simulation or spawn combat and quest actors.
