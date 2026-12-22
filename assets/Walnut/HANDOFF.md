# Walnut bank

The [habitat proposal](../Regalia/HABITATS.md) recesses a walnut vault into earth. The [camp guide](../Habitat/GUIDE.md) calls for a brass rim, visible lock, deposit slot and a mineral waterline.

The 162-unit-wide fixture uses one static mesh, 184 triangles, one double-sided material and a 1254 × 1254 painted atlas. The walnut has two uneven shoulders. A brass lip projects eight units beyond the turquoise door. Folded leaf sheets sit against mossy stone banks on either side. The game requests Walnut.vault for each bank entity at its ground anchor.

Run `python3 assets/Walnut/build.py` with NumPy to embed vault.png in vault.glb. The four atlas regions hold the hardware, shell grain, mossy stone and leaf. The generator samples them in pixel coordinates. Review.png shows front and oblique paint, clay and wireframe. Crossroads.png shows the fixture in the running client at 1280 × 720.
