# Forked signs and amber pod lamps

The [habitat brief](../Habitat/GUIDE.md) calls for bark boards on forked stems with clear live labels and amber pod windows. Each board has a shallow cut edge. The pod hangs from a bent stem on a short vine. The amber light is painted into the texture. Folded leaf sheets and flat ties keep the silhouette inexpensive.

| Node | Triangles | Game use |
| --- | ---: | --- |
| sign | 80 | Dewdrop Village, Crossroads Camp and Lookout Outpost |
| post | 72 | Two directional arrows at Crossroads Camp |
| lamp | 160 | Two village lamps |

Run `python3 assets/Sprig/build.py` with NumPy to rebuild sprig.glb from paint.png. The three static meshes share one double-sided material and a 1254 × 1254 atlas. The loader requests Sprig.sprig and clones one named node per ground anchor on the props layer. The lettering uses a depth-tested canvas texture in src/render3d/signText.ts, just above the bark face. The upper arrow carries Windy Peaks and Stone Hollow, the lower arrow points back to the village.

Review.png shows the unlabelled fixtures in paint, clay and wireframe. Village.png and Camp.png show their live text and surrounding scenery at 1280 × 720.
