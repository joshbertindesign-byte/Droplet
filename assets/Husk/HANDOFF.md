# Crossroads Camp folded seed husks

The [camp brief](../Habitat/GUIDE.md) asks for two halves of one folded husk, with ribs painted on the open face. The warm half sits at x 4470 and the cool half at x 4680. Both openings face inward toward the fire at x 4580. Their foot pivots sit at ground y 960 on the scenery layer.

## Geometry and paint budget

The [asset pipeline](../PIPELINE.md) budgets silhouette separately from painted detail. The [original Estuary tents](../Estuary/counts.json) cost 212 triangles near and 92 at middle distance. Two tents appear together. These static replacements use one fixed mesh each at 120 triangles for the warm tent and 144 for the cool tent (264 per camp), one opaque primitive, one material and one embedded 512 × 256 sRGB atlas per tent. No moving groups.

Four cross-sections define the narrow stalk, shoulder, crown fold and flared entrance. Each has six spans across the arch. The rind and lining cost 36 triangles apiece and the cut lip costs 12. Ground-contact edges meet the terrain. The warm half is wider and lower than the green half. Curved ribs, scale margins, fibres and wear are painted in separate rind and pith UV regions with padded borders.

Each 84-triangle shell carries a vine guyline tied to a forked twig. The warm tent has two cloth pennants and a painted, whipstitched indigo repair. The cool tent has two hanging pairs of drying leaves and a painted sprig on its outward panel. Fixed strips supply the rope, stake and hanging silhouettes. The rope twist, leaf veins and cloth stripe use trim swatches within the existing atlas.

## Rebuild and review

Run `python3 assets/Husk/build.py` with NumPy and Pillow. Pair.png shows the models enlarged under a 15° camera. Review.png shows both at one pixel per world unit in clay, wireframe, UV checker and painted views. The flat, low and steep views cover the game camera's elevations. The side and rear views inspect the mesh beyond normal play. These are standalone orthographic renders.

The game loads Husk.warm and Husk.cool through the existing decor view and dependency registry. For a gameplay check, approach the camp from both sides in depth and flat modes and check the entrances against the sign, characters and fire.
