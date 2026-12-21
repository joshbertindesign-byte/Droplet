"""Shrinks the large menu and effect paintings for download: PNG to WebP.

Run from the repo root after `node assets/bake-inventory.mjs` (which writes
PNGs), or after replacing src/assets/impacts.png:

    python3 assets/webp-menus.py

The four menu frames and the impact sheet go from about 7.5 MB to under 1 MB.
The small thumbnails stay PNG. The game loads either (render/uiart.ts, render/fx.ts).
"""
import os
from PIL import Image

BIG = ['src/assets/inventory/box.png', 'src/assets/inventory/garden.png', 'src/assets/inventory/vault.png', 'src/assets/inventory/workbench.png', 'src/assets/impacts.png']
for path in BIG:
    if not os.path.exists(path):
        continue
    out = path[:-4] + '.webp'
    Image.open(path).save(out, 'WEBP', quality=90, method=6)
    print(f'{path}: {os.path.getsize(path) // 1024} KB -> {os.path.getsize(out) // 1024} KB')
    os.remove(path)
