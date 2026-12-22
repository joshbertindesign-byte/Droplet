# Lookout Outpost

The [habitat guide](../Habitat/GUIDE.md) calls for a split reed holding a cupped seed casing. The two forks support the lid across an open viewing slot. Folded ladder rails hook over the front rim. Painted grain, lashings and stitched edges use the [walnut bank](../Walnut/vault.png) as the palette and brushwork reference.

Run `python3 assets/Reed/build.py` with NumPy to regenerate lookout.glb from paint.png. Its two nodes share one double-sided material and a 1254 × 1254 atlas. Each has one primitive. Place the nodes separately by name with their ground pivots at the map anchors.

| Node | Triangles | Placement |
| --- | ---: | --- |
| tower | 282 | x 7300, y 720, scenery |
| flag | 40 | x 7700, y 720, props |

The game requests Reed.lookout through NEEDS3D.decor. The tower is static. The existing flag view sways the pole and tapered cloth about the foot. Review.png shows both fixtures side by side for inspection in paint, clay and wireframe. Outpost.png shows the gameplay spacing at 1280 × 720.
