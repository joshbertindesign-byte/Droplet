"""Mead · stats.py — how even the unwrap is.

Stretch is the ratio of the two singular values of each triangle's UV-to-surface map (1 is ideal).
Density is texels per game pixel at 512, the thing the Slip check leaves out; fill is the share of the map in use.
"""
import json
import numpy as np

for name in ['hive']:
    tris = json.load(open(name + '.json'))['tris']
    stretch, density, area, by = [], [], 0., {}
    for tag, uv, loc, n in tris:
        uv, p = np.array(uv), np.array(loc)[:, :3]
        if tag in ('daisy', 'button'):            # painted in their own flat plane: measure against the mesh instead
            continue
        e = np.diff(p, axis=0)
        # an orthonormal frame in the triangle's plane, so the map is 2 by 2
        a = e[0] / np.linalg.norm(e[0])
        nrm = np.cross(e[0], e[1])
        if np.linalg.norm(nrm) < 1e-9:
            continue
        b = np.cross(nrm / np.linalg.norm(nrm), a)
        flat = np.stack([e @ a, e @ b], 1)
        s = np.linalg.svd(np.linalg.solve(flat, np.diff(uv, axis=0)), compute_uv=False) * 512
        stretch.append(s[0] / s[1])
        density.append(np.sqrt(s[0] * s[1]))
        by.setdefault(tag, []).append(np.sqrt(s[0] * s[1]))
        area += abs(np.linalg.det(np.diff(uv, axis=0))) / 2
    print(name, len(tris), 'triangles')
    print('  stretch  median %.3f  90th %.3f  99th %.3f  max %.3f' % tuple(np.percentile(stretch, [50, 90, 99, 100])))
    print('  density  median %.2f texels per pixel, map fill %.0f%% (daisy excluded)' % (np.median(density), 100 * area))
    print('  by tag  ', '  '.join('%s %.1f' % (t, np.median(v)) for t, v in sorted(by.items())))
