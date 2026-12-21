"""Mead · paint.py — paints hive.png from hive.json and hive-ao.png.

Every texel is painted from where it sits on the model (object or part coordinates, in game
pixels), never from its place in the map, so designs run unbroken across UV seams.
The palette is Slip's: burnt orange to gold, plum ink, teal enamel, the sack's rope red.
"""
import json
import numpy as np
from numpy import sin, cos, pi, exp, hypot, arctan2, floor
from scipy.ndimage import distance_transform_edt, gaussian_filter
from PIL import Image, ImageDraw

INK, CREAM = '3b1a2b', 'fff3b5'
D = {}          # the model's dimensions, read from hive.json (forms.py is their one source)


def col(c):
    return np.array(list(bytes.fromhex(c)), float) if isinstance(c, str) else c


def cl(a):
    return np.clip(a, 0, 1)


def mix(a, b, t):
    return col(a) + (col(b) - col(a)) * cl(np.asarray(t, float))[..., None]


def shade(c, t):
    return col(c) * np.asarray(t, float)[..., None]


def G(x, r):
    return exp(-(x / r) ** 2)


def step(a, b, x):
    t = cl((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def ramp(x, stops):
    """Piecewise colour ramp: stops are (position, hex)."""
    out = mix(stops[0][1], stops[0][1], 0 * x)
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        out = np.where(((x >= a) & (x < b))[..., None], mix(ca, cb, (x - a) / (b - a)), out)
    return np.where((x >= stops[-1][0])[..., None], col(stops[-1][1]), out)


def noise(x, y, z, scale=1.):
    """Smooth value noise in -1..1 (hashed lattice, trilinear)."""
    p = np.stack(np.broadcast_arrays(x, y, z), -1) / scale
    i = floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (i[..., 0] + dx) * 374761393 + (i[..., 1] + dy) * 668265263 + (i[..., 2] + dz) * 1274126177
                h = (h ^ (h >> 13)) * 1103515245 & 0x7fffffff
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * (h / 0x3fffffff - 1)
    return out


def fbm(x, y, z, scale):
    return .6 * noise(x, y, z, scale) + .28 * noise(x, y, z, scale / 2.1) + .12 * noise(x, y, z, scale / 4.3)


def gold(a):
    return mix(mix('a53f15', 'f9a128', .62 + .43 * cos(3 * a - 1)), 'fff89b', .88 * G(sin(a + .69), .26) + .49 * G(sin(a - 1.1), .18))


def stud(c, x, y, r):
    """A gold rivet, as on the crate."""
    d = hypot(x, y) / r
    c = mix(c, '351d30', cl((1.3 - d) * 6))
    c = mix(c, mix('9f4418', 'ffd057', .75 + .6 * y / r), cl((1 - d) * 6))
    return mix(c, 'fffac0', G(hypot(x + .29 * r, y - .43 * r), .3 * r))


def wood(u, v, seed=0.):
    """Slip's plank: u along the grain, v across."""
    line = v + .28 * sin(u * .42 + sin(v) + seed) + .35 * noise(u * .3, v, seed, 1.7)
    return mix('742518', 'ffb73d', .56 + .14 * sin(line * 4) + .1 * sin(9 * line) + .08 * sin(u * .5 + v))


def straw_tone(t):
    """Light across one bundle of straw: t runs from its shaded underside to its lit shoulder."""
    return ramp(t, [(0, '6e2a10'), (.1, 'a94c16'), (.32, 'dc8420'), (.58, 'f6aa30'), (.82, 'ffcf5c'), (.93, 'ffb840'), (1, 'b85e1e')])


def honey(c, d, lit):
    """Lay honey over c. d is the signed distance to its edge in pixels (inside is negative); lit places the shine."""
    body = mix(mix('e25300', 'ffad0c', cl(-d / 2.6)), 'fff2ae', lit)
    c = mix(c, '7a2408', cl(1 - np.abs(d + .1) / .6) * .95)          # the dark rim an enamel line would leave
    return mix(c, body, cl((-d - .35) / .35))


def drips(th, y, r, up):
    """Signed distance to the honey that has run out from under the lid, and where it shines."""
    d = 9. + 0 * y
    shine = 0 * y
    for th0, end, w in ((.47, 22.6, 3.0), (.80, 33.8, 2.3), (.21, 40.2, 2.0), (1.04, 41.8, 1.7)):
        x = (th - th0) * r + .35 * sin(y * .55 + th0 * 9)              # a little wander on the way down
        bulb = w * 1.22
        run = np.abs(x) - w * (1 - .16 * G(y - end - 5, 3.2))          # the neck thins just above the bead
        bead = hypot(x, (y - (end + bulb)) * np.where(y < end + bulb, .82, 1)) - bulb
        d = np.minimum(d, np.where(y > end + bulb, run, bead))
        shine = np.maximum(shine, .55 * G(x + .45 * w, .17 * w) * step(end + bulb * 1.6, end + bulb * 3.2, y) * (1 - step(39.5, 42.5, y)) * cl(1 - 2.2 * up))
        shine = np.maximum(shine, G(hypot(x + .38 * bulb, y - end - 1.3 * bulb), .42 * bulb))
    sheet = (43.9 + 1.1 * sin(th * 13.) + .5 * sin(th * 29.)) - y        # the pool along the lid, wavy below
    sheet = np.maximum(sheet, np.abs(th - .6) * r - .44 * r)
    return np.minimum(d, sheet), shine


def paint(tag, p, n):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    th = arctan2(x, z)                     # 0 at the door, positive toward +X
    r = hypot(x, z)
    mottle = 1 + .05 * fbm(x, y, z, 9.) + .03 * noise(x, y, z, 2.3)
    door, pin = D['door'], D['daisy']['turn']
    facet = (th / (pi / 6)) % 1 - .5          # -0.5..0.5 across one of the twelve sides

    if tag == 'straw':
        crease, belly = np.array(D['crease']), np.array(D['belly'])
        k = np.clip(np.searchsorted(crease, y) - 1, 0, 3)
        h = crease[k + 1] - crease[k]
        t = (y - crease[k]) / h
        arc = th * belly[k]
        c = straw_tone(t)
        # the original's alternating bands, kept as a quiet shift of hue from coil to coil
        c = c * np.where(k % 2 == 0, 1., 1.035)[:, None] * np.array([1, 1, 1.]) + np.where(k % 2 == 0, -1., 1.)[:, None] * np.array([0, 5., 9.])
        # strands lie along the coil: seven to ten straws to a bundle, broken up along their length
        wob = .5 * sin(arc * .21 + k * 1.7) + .28 * sin(arc * .83 + k) + .9 * noise(arc * .16, t * 3, k, 1.)
        lane = t * h / 1.38 + wob
        straw = lane - floor(lane)
        c = shade(c, 1 + (.075 * sin(2 * pi * straw) - .08 * G(straw - .5, .11)) * step(.05, .16, t) * (1 - .6 * step(.8, .95, t)))
        c = shade(c, 1 + .045 * noise(arc * .5, floor(lane) * 7.3, k, 1.))               # each straw its own tone
        # cane binding: short slanted stitches, the slant turning on every other coil
        q = (arc + np.where(k % 2 == 0, 1, -1) * (t - .5) * 3.4 + k * 2.9) / 5.8
        d = (q - floor(q) - .5) * 5.8
        on = step(.13, .24, t) * (1 - step(.76, .9, t))
        c = mix(c, '9a4416', .55 * cl((.5 - np.abs(d - .85)) / .3) * on)             # the shadow each one casts
        c = mix(c, mix('ffdc7c', 'fff2b4', t), .85 * cl((.5 - np.abs(d)) / .25) * on)
        # the crease between coils, and the light catching the shoulder under it
        c = mix(c, '4f1f1e', cl((.065 - t) / .035) + cl((t - .95) / .03))
        c = mix(c, 'ffe9a2', .55 * G(t - .845, .035))
        c = shade(c, mottle * (.9 + .1 * step(0, 12, y)))
        d, shine = drips(th, y, r, np.abs(n[:, 1]))
        return honey(c, d, shine)

    if tag == 'plinth':
        stave = floor(th / (pi / 6))
        c = shade(wood(y * 2.2 + stave * 5.3, facet * 9, 2.), .86 + .1 * sin(stave * 4.1))
        c = mix(c, '4a1a22', cl((np.abs(facet) - .455) / .03))
        band = np.abs(y - 2.2)
        c = mix(c, '2b1223', band < 1.42)
        c = mix(c, mix('074257', '35c2b2', .5 + .34 * (y - 2.2) + .12 * sin(th * 5 + 1)), band < 1.1)
        c = mix(c, '89e6c3', (y > 2.92) & (y < 3.2))
        c = stud(c, facet * 17.1, y - 2.2, .82)
        c = mix(c, 'ffcf61', y > 4.02)
        c = mix(c, '4a1a22', cl((.45 - y) / .3))
        return shade(c, mottle)

    if tag == 'deck':
        c = shade(wood(th * 28, (r - 27) * 1.4, 4.), 1.02)
        c = mix(c, '5a2023', cl((np.abs(facet) - .46) / .03))
        c = mix(c, 'ffcf61', r > 31.4 / cos(np.abs(facet) * pi / 6))
        return shade(c, mottle)

    if tag in ('under', 'boardunder'):
        return shade(mix('3a1622', '5a2420', .5 + .5 * noise(x, y, z, 4.)), mottle)

    if tag == 'board':
        top = n[:, 1] > .5
        plank = np.where(z < 31.6, 0., 1.)
        c = shade(wood(x * 1.1 + plank * 7.7, (z - 31.6) * 1.25, 1.), 1.06 - .1 * plank)
        c = mix(c, '4a1a22', G(z - 31.6, .28))
        c = mix(c, 'ffd873', .7 * G(z - 32.1, .22))
        for sx in (-1, 1):
            c = stud(c, x - sx * 8.4, z - 35.4, .62)
        c = mix(c, '1c0c20', .95 * step(34.2, 30.5, z) * (np.abs(x) < door['w'] + .6))      # the floor of the doorway falls into shadow
        c = mix(c, 'ffcf61', .6 * (z > 38.1 - np.maximum(0, np.abs(x) - 7.4)))
        d = hypot((x - 4.9) / 1.5, (z - 35.6) / 1.05) - 1                                   # one bead of honey on the step
        c = honey(c, d * 1.2, G(hypot(x - 4.5, z - 35.3), .5))
        side = shade(wood(x * .9 + z * .7, (y - 3.1) * 2.6, 6.), .72)
        side = mix(side, '4a1a22', (y < 1.95) | (y > 4.52))
        side = mix(side, 'ffcf61', (y > 4.16) & (y < 4.52))
        return shade(np.where(top[:, None], c, side), mottle)

    if tag in ('frame', 'jamb', 'reveal'):
        s = p[:, 3]                                   # -1 back of the reveal, 0 inner edge, 1 outer edge, 2 back of the jamb
        if tag == 'reveal':
            c = mix('5e2419', '190c22', step(0, -.6, s))
            return shade(mix(c, 'ffb245', cl((s + .07) / .05)), mottle)
        spring = door['side']                         # where the posts end and the arch begins
        arch = y > spring
        a = arctan2(np.maximum(y - spring, 0), x)
        block = floor(np.where(arch, a / (pi / 5), np.where(x > 0, -1, 5)))      # five blocks over the arch, a post each side
        key = block == 2
        c = shade(wood(np.where(arch, a * 9.5, (y - spring) * .9) + block * 3.7, s * 5.2, 3.), 1.14 + .08 * sin(block * 2.3))
        joint = np.where(arch, np.abs((a / (pi / 5) + .5) % 1 - .5) * (pi / 5) * 8., np.abs(y - spring))
        c = mix(c, '4a1a22', cl((.42 - joint) / .2))
        # keystone: teal enamel with a cream drop, as over the village's cave door
        c = mix(c, mix('074257', '35c2b2', .45 + .55 * s + .1 * sin(x * 2)), key & (joint > .5))
        if tag == 'frame':
            top = (spring + door['w'] + door['mid'] + door['tall']) / 2          # the middle of the keystone
            dy = (y - top + .9) / 1.35
            drop = (hypot(x, dy * 1.35 - .1) < .85) | ((np.abs(x) < .8 * (1 - dy)) & (dy > 0) & (dy < 1))
            c = mix(c, CREAM, drop & key)
            for sx in (-1, 1):
                c = stud(c, x - sx * (door['w'] + door['wide']) / 2, y - 7.6, .62)
            c = mix(c, '45182a', (s < .14) | (s > .9))
            c = mix(c, 'ffd873', (s > .16) & (s < .28) & ~key)
            c = mix(c, '9ff0d2', (s > .16) & (s < .28) & key)
        else:
            c = shade(c, .74 - .18 * (s - 1))
            c = mix(c, 'ffcf61', .8 * cl((1.07 - s) / .05))
        return shade(c, mottle)

    if tag == 'comb':
        # wax comb at the back of the dark: hexagons, lit from low down as if by the honey
        u, v = x / 1.5, (y - D['stand']) / 1.5
        row = floor(v / .866)
        uu = u + .5 * (row % 2)
        cx, cy = floor(uu) + .5, (row + .5) * .866
        d = np.maximum(np.abs(uu - cx), (np.abs(uu - cx) * .5 + np.abs(v - cy) * .866)) / .5       # 0 at a cell's middle, 1 at its wall
        glow = G(hypot(x * .8, y - 6.), 5.4)
        c = mix('0e0716', '26101f', .15 + .6 * glow)
        c = mix(c, mix('3c1612', 'c2661a', glow), cl((d - .74) / .18) * (.08 + .5 * glow))
        capped = (noise(cx * 3.1, cy * 5.7, 2., 1.) > .4) & (cy * 1.5 < 4.2)
        c = mix(c, mix('b8560e', 'ffc233', cl(1.2 - d - .25 * (v - cy))), capped & (d < .7))
        return shade(c, .88 + .12 * mottle)

    if tag in ('brim', 'eave', 'crown'):
        # the lid is plaited straw like the keeper's hat: rounds of braid from the middle out
        along = r if tag != 'crown' else 12.6 - hypot(12.6 - r, y - D['ribbon'][1])
        rnd = along / 1.55
        t = rnd - floor(rnd)
        lit = {'brim': .72, 'eave': .26, 'crown': .78}[tag] + .1 * sin(th - .6) + (.012 * (y - D['ribbon'][1]) if tag == 'crown' else 0)
        c = ramp(cl(lit + .2 * (t - .5)), [(0, '7f3113'), (.25, 'b8561a'), (.5, 'e6952a'), (.72, 'fdbd45'), (1, 'ffdc7c')])
        c = mix(c, 'a04a16', .7 * cl((.16 - t) / .1))
        c = mix(c, 'ffeaa6', .5 * G(t - .62, .1))
        c = shade(c, 1 + .07 * sin(th * floor(along * 2.1 + 3) * 2 + floor(rnd) * 2.4))        # the plait
        if tag == 'brim':
            edge = r / cos(np.abs(facet) * pi / 6)
            c = mix(c, '6a2a1c', cl((edge - 20.3) / .25))
            c = mix(c, 'fff0b0', .8 * G(edge - 19.7, .28))
            # the ribbon's two tails lie on the brim either side of the daisy
            for th0, far, wide in ((pin + .4, 19.2, 1.4), (pin - .42, 18.4, 1.25)):
                u = (th - th0) * r + .5 * sin(r * .7 + th0)
                d = np.maximum(np.abs(u) - wide, r - (far - np.abs(u) * .9))
                rib = mix('8f1232', 'ff4b3a', .55 + .35 * sin(r * 1.3 + th0 * 5) - .3 * (u / wide))
                rib = mix(rib, 'ffbf4d', np.abs(np.abs(u) - wide + .38) < .15)
                c = mix(c, '4a1426', cl((.45 - d) / .3))
                c = mix(c, rib, cl(-d / .3))
        if tag == 'crown':
            c = mix(c, '6a2a1c', .8 * cl((y - 60.0) / .5))
        return shade(c, mottle)

    if tag == 'ribbon':
        y0, y1 = D['ribbon']
        v = (y - y0) / (y1 - y0)
        c = ramp(v, [(0, '6d0e2c'), (.2, 'b5182f'), (.55, 'ee2f38'), (.8, 'ff6a48'), (1, 'd3222f')])
        c = shade(c, 1 + .1 * sin(th * 3 + .8) + .05 * sin(th * 11))
        c = mix(c, 'ffc552', (np.abs(v - .13) < .05) | (np.abs(v - .88) < .05))
        c = mix(c, '5a0e26', cl((.05 - v) / .04))
        k = (th - pin) * 13.2                                   # the knot the daisy is pinned through
        c = mix(c, '7a1030', .7 * G(np.abs(k) - 2.6, .5))
        c = mix(c, 'ff7a52', .5 * G(k, 1.3) * G(v - .6, .25))
        return shade(c, mottle)

    if tag == 'tuft':
        a = arctan2(x - .6, z - .2)
        strand = sin(a * 11 + .7 * sin(y * 2.)) + .5 * sin(a * 23 + y)
        c = ramp(cl(.55 + .2 * strand + .05 * (y - 62)), [(0, '8f3a14'), (.35, 'd9832a'), (.65, 'ffc24d'), (1, 'ffe596')])
        cord = np.abs(y - 62.2)
        c = mix(c, '5a0e26', cord < .78)
        c = mix(c, mix('b5182f', 'ff5a40', .5 + .5 * cos(a * 6 + y * 5)), cord < .56)
        c = mix(c, 'ffc552', (cord < .56) & (sin(a * 6 + y * 5) > .82))
        return shade(c, mottle)

    if tag == 'tips':
        c = mix('c06a20', 'ffd772', .5 + .45 * sin(x * 5.2 + 1) * sin(z * 5.2 + sin(x * 2)))
        return mix(c, '7a3214', cl((1.6 - hypot(x - 1.9, z - .5)) / 2.5) * .6)

    if tag == 'daisy':
        rad = hypot(x, y) / D['daisy']['size']         # the flower's own flat plane: 0 at its heart, 1 at a petal's tip
        a = (arctan2(y, x) + pi / 2) / (2 * pi / D['daisy']['petals'])
        off = a - floor(a + .5)                        # -0.5..0.5 across a petal
        c = ramp(rad, [(0, 'c97a2e'), (.34, 'efb873'), (.5, 'ffe8c0'), (.72, 'fffaf0'), (1, 'ffffff')])
        c = mix(c, 'f1c98f', .55 * G(off, .045) * step(.3, .54, rad) * (1 - step(.74, .95, rad)))     # the fold down each petal
        c = mix(c, 'e9b276', cl((np.abs(off) - .33) / .1) * .8)                                    # its edges turn away
        c = mix(c, '9c4a1c', cl((np.abs(off) - .44) / .04) * (1 - step(.43, .64, rad)))            # and part near the heart
        return shade(c, 1 + .02 * noise(x, y, 0, 1.2))

    if tag == 'button':
        c = mix('f07a08', 'ffcf3f', G(hypot(x + .9, y - 1.), 1.9))
        c = shade(c, 1 + .1 * sin(x * 6.) * sin(y * 6. + 1.))
        c = mix(c, 'fff3b5', .8 * G(hypot(x + 1.1, y - 1.2), .55))
        return mix(c, '8c2d0a', cl((hypot(x, y) - 2.6) / .32))

    raise ValueError(tag)


def bake(name, S=1024):
    data = json.load(open(name + '.json'))
    records = data['tris']
    D.update(data['dims'])
    grid = Image.new('RGB', (S, S), '#102733')
    draw = ImageDraw.Draw(grid)
    pix = np.zeros((S, S, 3))
    hit = np.zeros((S, S), bool)
    groups, over = {}, 0
    for tag, uv, loc, n in records:
        pts = np.array(uv) * [S, -S] + [0, S]
        draw.polygon([tuple(q) for q in pts], outline='#8dddd1')
        x0, y0 = np.maximum(0, floor(pts.min(0)).astype(int))
        x1, y1 = np.minimum(S, np.ceil(pts.max(0)).astype(int))
        if abs(np.linalg.det(pts[1:] - pts[0])) < 1e-9:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1]
        v = (np.stack([xx, yy], -1) + .5 - pts[0]) @ np.linalg.inv(pts[1:] - pts[0])
        w = np.concatenate([1 - v.sum(-1, keepdims=True), v], -1)
        mask = w.min(-1) >= -1e-4
        if not mask.any():
            continue
        i, j = yy[mask], xx[mask]
        over += hit[i, j].sum()
        hit[i, j] = True
        groups.setdefault(tag, []).append(np.column_stack([i, j, w[mask] @ np.array(loc), np.tile(n, (len(i), 1))]))
    for tag, parts in groups.items():
        q = np.vstack(parts)
        pix[q[:, 0].astype(int), q[:, 1].astype(int)] = paint(tag, q[:, 2:-3], q[:, -3:])
    # occlusion darkens toward plum rather than grey, as a painted shadow would
    ao = gaussian_filter(np.array(Image.open(name + '-ao.png').convert('L').resize((S, S)), float) / 255, 1.5)
    k = (.3 + .7 * ao ** 1.5)[..., None]
    pix *= np.array([.5, .34, .43]) * (1 - k) + k
    pix += np.random.default_rng(7).normal(0, 3., (S, S, 1))
    pix = pix[tuple(distance_transform_edt(~hit, return_distances=False, return_indices=True))]
    Image.fromarray(np.clip(pix, 0, 255).astype('uint8')).resize((512, 512), Image.Resampling.LANCZOS).save(name + '.png')
    grid.save(name + '-uv.png')
    print(name, 'texels painted twice:', int(over), '| map in use: %.0f%%' % (100 * hit.mean()))


if __name__ == '__main__':
    for name in ['hive']:
        bake(name)
