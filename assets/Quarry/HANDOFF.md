# Old Quarry

The [Habitat guide](../Habitat/GUIDE.md) calls for exposed chipped strata, a pale mineral line and a clear golem silhouette. The chalk band follows local height on the lower slabs. The small bevels and tilted caps carry the silhouette, while the painted atlas carries the finer cracks and warm edge wear.

| Node | Triangles | Placement |
| --- | ---: | --- |
| quarryBank | 99 | Low outcrop beside the arena |
| quarryStack | 165 | Split tower with offset ledges |
| scree | 33 | Loose rock at the foot of a cluster |

Run `python3 assets/Quarry/build.py` with NumPy to rebuild quarry.glb. Three static meshes share a double-sided material and the 1254 × 1254 paint.png atlas. Use one named node per placement. Each pivot is at ground level. The buried undersides are open.

The two map rocks use the same model library as the merged scenery row. In perspective mode the deck and cliff use a repeating crop of the upper-left slate panel. The old-quarry zone bounds separate these surfaces from Lookout Outpost above. The flat camera uses the two map rocks with its own tile renderer.

Review.png shows the three pieces together with paint, clay and wireframe views. OldQuarry.png captures the default camera in the running game at 1280 × 720. Check the golem against the low bank and watch the spikes extend on either side of the pillars.
