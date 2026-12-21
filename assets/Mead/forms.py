"""Mead · forms.py  — builds the hive, unwraps it and bakes ambient occlusion.

    blender -b -t 3 -P forms.py -- bake      full pass (geometry, UVs, AO, hive.json, forms.blend)
    blender -b -P forms.py -- clay           geometry only, straight to hive.glb for a quick look

Game pixels, Y up, Z toward the camera, origin at the middle of the base (as the Slip props).
Every face carries a tag and, per corner, the local coordinates paint.py paints in.
"""
import bpy, bmesh, json, os, sys
from math import sin, cos, pi, hypot, radians

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
N = 12        # sides of every turned part
PHASE = .5    # a face (not an edge) looks at the camera: the doorway is cut out of it
FRONT, BACK = (8, 3), (3, 8)   # columns that bound the front (210 degrees) and back (150 degrees) UV islands
# Texel share per tag (1 = the density of the straw the camera sees).
WEIGHT = dict(under=.2, deck=.8, eave=.7, reveal=.8, comb=1.1, frame=1.15, daisy=1.3, button=1.3, boardunder=.3)
REAR = .75    # islands that only face away from the game camera


class Form:
    def __init__(self):
        self.V, self.F, self.sharp, self.seam, self.islands = [], [], set(), set(), 0

    def vert(self, p):
        self.V.append(tuple(float(c) for c in p))
        return len(self.V) - 1

    def face(self, ids, tag, loc, smooth=True, uv=None, weight=1.):
        self.F.append(dict(ids=list(ids), tag=tag, loc=[[float(c) for c in l] for l in loc], smooth=smooth, uv=uv, weight=weight))

    def mark(self, kind, a, b):
        getattr(self, kind).add((min(a, b), max(a, b)))


def P(y, r, **k):
    """A row of a turned profile. Options hold from this row up: tag, uv ('strip' or 'unwrap'),
    skip (columns left open). cut starts a new UV island here; sharp makes the ring a hard edge."""
    return dict(y=y, r=r, **k)


def lathe(f, rows, n=N, phase=PHASE, shift=None, splits=(FRONT, BACK), smooth=True):
    """Turn a profile about Y. Walk the rows with the solid on your left (up the outside,
    inward over a top, outward under an overhang) and the faces look out."""
    base = len(f.V)
    pts = []
    for j, row in enumerate(rows):
        dx, dz = shift(j) if shift else (0, 0)
        for i in range(n):
            a = 2 * pi * (i + phase) / n
            p = (dx + row['r'] * sin(a), row['y'], dz + row['r'] * cos(a))
            pts.append(p)
            f.vert(p)
    at = lambda j, i: base + j * n + i % n
    # Bands inherit their settings from the last row that set them.
    state = dict(tag=None, uv='strip', skip=())
    groups, group = [], None
    for j, row in enumerate(rows[:-1]):
        fresh = j == 0 or row.get('cut') or any(k in row for k in ('tag', 'uv'))
        state.update({k: row[k] for k in ('tag', 'uv', 'skip') if k in row})
        if fresh:
            group = dict(bands=[], **{k: state[k] for k in ('tag', 'uv')})
            groups.append(group)
        group['bands'].append((j, tuple(state['skip'])))
    for j, row in enumerate(rows):
        if row.get('sharp'):
            for i in range(n):
                f.mark('sharp', at(j, i), at(j, i + 1))
    for g in groups:
        js = [j for j, _ in g['bands']]
        lo, hi = js[0], js[-1] + 1
        ref = sum(rows[j]['r'] for j in range(lo, hi + 1)) / (hi - lo + 1)      # the strip's width follows the mean radius
        run = {lo: 0.}
        for j in range(lo, hi):
            run[j + 1] = run[j] + hypot(rows[j + 1]['r'] - rows[j]['r'], rows[j + 1]['y'] - rows[j]['y'])
        for a, b in splits:
            cols = [(a + k) % n for k in range((b - a) % n or n)]
            rear = (a, b) == BACK
            for j, skip in g['bands']:
                for k, i in enumerate(cols):
                    if i in skip:
                        continue
                    ids = [at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)]
                    uv = None
                    if g['uv'] == 'strip':
                        step = 2 * pi * ref / n
                        ox = 1000. * f.islands
                        uv = [(ox + k * step, run[j]), (ox + (k + 1) * step, run[j]), (ox + (k + 1) * step, run[j + 1]), (ox + k * step, run[j + 1])]
                    f.face(ids, g['tag'], [pts[q - base] for q in ids], smooth, uv, (REAR if rear else 1.) * WEIGHT.get(g['tag'], 1.))
                f.mark('seam', at(j, a), at(j + 1, a))
                f.mark('seam', at(j, b), at(j + 1, b))
            f.islands += 1
        for j in (lo, hi):
            for i in range(n):
                f.mark('seam', at(j, i), at(j, i + 1))
    return [[at(j, i) for i in range(n)] for j in range(len(rows))]


def cap(f, ring, tag, up=True, smooth=False):
    """Close a ring with one flat polygon."""
    ids = list(ring) if up else list(reversed(ring))
    f.face(ids, tag, [f.V[i] for i in ids], smooth, None, WEIGHT.get(tag, 1.))


def loft(f, rings, tags, extra, sharp=True):
    """Skin a list of open outlines (each the same length). extra[j] is a fourth paint coordinate for ring j."""
    ids = [[f.vert(p) for p in ring] for ring in rings]
    m = len(rings[0])
    for j in range(len(rings) - 1):
        for i in range(m - 1):
            q = [ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]]
            e = [extra[j], extra[j], extra[j + 1], extra[j + 1]]
            f.face(q, tags[j], [list(f.V[v]) + [s] for v, s in zip(q, e)], True, None, WEIGHT.get(tags[j], 1.))
    for j in range(len(rings)):
        for i in range(m - 1):
            if sharp:
                f.mark('sharp', ids[j][i], ids[j][i + 1])
            f.mark('seam', ids[j][i], ids[j][i + 1])
    return ids


# ------------------------------------------------------------------ the hive

STAND = 4.4                                   # top of the plinth
COILS = [(31.5, 18.2, 26.2), (28.4, 29.0, 21.4), (23.4, 38.6, 15.4), (17.0, 47.8, 11.8)]   # belly radius, top, radius at the top crease
DOOR = dict(w=6.3, side=11.6, wide=8.8, mid=11.9, tall=9.2, front=33.4, lip=32.7, back=25.6, sink=24.)
DAISY = dict(turn=radians(-38), lean=radians(58), r=12.7, y=52.9, size=9.0, cup=3.0, petals=6)
RIBBON = (49.6, 52.9)
# paint.py reads these from hive.json, so the two files cannot drift apart
DIMS = dict(stand=STAND, crease=[STAND] + [c[1] for c in COILS], belly=[c[0] for c in COILS], door=DOOR, daisy=DAISY, ribbon=RIBBON)


def hive(f):
    # Stand: a hooped wooden plinth. Only the rim of its top ever shows, so the top is a ring.
    rings = lathe(f, [P(0, 33.0, tag='plinth', sharp=True), P(STAND, 32.2, sharp=True, tag='deck'), P(STAND, 27.4)])
    cap(f, rings[0], 'under', up=False)

    # Skep: four straw coils. Each is its own pair of straight UV strips; the creases are hard edges.
    rows, y0, r0 = [], STAND, 28.8
    for k, (belly, top, crease) in enumerate(COILS):
        h = top - y0
        rows += [P(y0, r0, sharp=True, cut=True, tag='straw', skip=(N - 1,) if k == 0 else ()),
                 P(y0 + .27 * h, belly), P(y0 + .71 * h, belly - .3 - .25 * k)]
        y0, r0 = top, crease
    rows.append(P(y0, r0))
    lathe(f, rows)

    # Lid: the keeper's straw hat. Underside of the brim, brim, ribbon, crown.
    lathe(f, [P(47.3, 11.6, tag='eave'), P(45.9, 20.9, sharp=True, tag='brim'),
              P(RIBBON[0], 13.4, sharp=True, tag='ribbon'), P(RIBBON[1], 12.6, tag='crown', uv='unwrap'),
              P(57.6, 8.2), P(60.6, 2.4)])

    # Top knot: a bound sheaf, leaning the way a droplet's tip does.
    lean = [(0, 0), (.3, .1), (.6, .2), (1.9, .5)]
    rings = lathe(f, [P(59.6, 3.7, tag='tuft'), P(61.7, 2.5), P(62.7, 2.55), P(65.4, 4.1, sharp=True)], n=6, phase=0,
                  shift=lambda j: lean[j], splits=((3, 3),))
    cap(f, rings[-1], 'tips')

    # Doorway: a real opening. Outer wall, face, reveal, and the comb at the back.
    d = DOOR
    turn = [(1, 0)] + [(cos(radians(a)), sin(radians(a))) for a in range(0, 181, 30)] + [(-1, 0)]
    sq = lambda c: (1 if c > 0 else -1) * abs(c) ** (2 / 3)          # squarer shoulders: they cover the hole in the coil
    inner = [(d['w'] * c, STAND if i in (0, 8) else d['side'] + d['w'] * s) for i, (c, s) in enumerate(turn)]
    outer = [(d['wide'] * sq(c), STAND if i in (0, 8) else d['mid'] + d['tall'] * sq(s)) for i, (c, s) in enumerate(turn)]
    ring = lambda line, z: [(x, y, z) for x, y in line]
    ids = loft(f, [ring(outer, d['sink']), ring(outer, d['lip']), ring(inner, d['front']), ring(inner, d['back'])],
               ['jamb', 'frame', 'reveal'], [2, 1, 0, -1])
    cap(f, ids[3], 'comb')

    # Doorstep: a board the frame stands on, run back under the opening as its floor.
    x, z0, z1, z2, lo, hi = 10.6, 24.6, 35.4, 38.6, 1.5, 4.75
    line = [(-x, z0), (-x, z1), (-x + 3.2, z2), (x - 3.2, z2), (x, z1), (x, z0)]
    low = [f.vert((px, lo, pz)) for px, pz in line]
    top = [f.vert((px, hi, pz)) for px, pz in line]
    for i in range(5):
        q = [low[i], low[i + 1], top[i + 1], top[i]]
        f.face(q, 'board', [f.V[v] for v in q], False)
        f.mark('seam', top[i], top[i + 1]); f.mark('seam', low[i], low[i + 1])
    f.mark('seam', low[0], top[0]); f.mark('seam', low[5], top[5])
    cap(f, top, 'board')
    cap(f, low, 'boardunder', up=False)

    # Daisy: a fixed cupped cutout pinned to the ribbon, its lowest petal resting on the brim.
    s = DAISY
    out = (sin(s['turn']), 0, cos(s['turn']))
    side = (cos(s['turn']), 0, -sin(s['turn']))
    up = tuple(-o * cos(s['lean']) + (sin(s['lean']) if i == 1 else 0) for i, o in enumerate(out))
    nor = tuple(o * sin(s['lean']) + (cos(s['lean']) if i == 1 else 0) for i, o in enumerate(out))
    heart = tuple(o * s['r'] + (s['y'] if i == 1 else 0) for i, o in enumerate(out))
    place = lambda u, v, w: tuple(heart[i] + u * side[i] + v * up[i] + w * nor[i] for i in range(3))
    m = s['petals']
    rim, flat = [], []
    for k in range(m):
        for da, rad in ((-.5, .42), (-.32, .9), (-.12, 1.), (.12, 1.), (.32, .9)):     # valley, then a broad round end
            a = 2 * pi * (k + da) / m - pi / 2
            u, v = s['size'] * rad * cos(a), s['size'] * rad * sin(a)
            rim.append(f.vert(place(u, v, s['cup'] * rad)))
            flat.append((u, v, 0))
    c = f.vert(place(0, 0, 0))
    for i in range(len(rim)):
        j = (i + 1) % len(rim)
        f.face([c, rim[i], rim[j]], 'daisy', [(0, 0, 0), flat[i], flat[j]], True, None, WEIGHT['daisy'])
    eye = [(3.1 * cos(2 * pi * k / 8), 3.1 * sin(2 * pi * k / 8), 0) for k in range(8)]
    ids = [f.vert(place(u, v, 1.8)) for u, v, _ in eye]
    f.face(ids, 'button', eye, False, None, WEIGHT['button'])


# ------------------------------------------------------------------ Blender

def islands_of(bm, uvl):
    """Faces grouped by UV connectivity."""
    parent = list(range(len(bm.faces)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for e in bm.edges:
        if len(e.link_loops) != 2:
            continue
        a, b = e.link_loops
        same = lambda l, m: (l[uvl].uv - m[uvl].uv).length < 1e-5
        if same(a, b.link_loop_next) and same(a.link_loop_next, b):
            parent[find(a.face.index)] = find(b.face.index)
    out = {}
    for face in bm.faces:
        out.setdefault(find(face.index), []).append(face)
    return list(out.values())


def make(name, builder):
    f = Form()
    builder(f)
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x, -z, y) for x, y, z in f.V], [], [q['ids'] for q in f.F])
    me.update()
    assert len(me.polygons) == len(f.F), 'a face was dropped'
    ob = bpy.data.objects.new(name, me)
    scene = bpy.context.scene
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    for poly, q in zip(me.polygons, f.F):
        poly.use_smooth = q['smooth']
    edge = {tuple(sorted(e.vertices)): e for e in me.edges}
    for key in f.sharp:
        if key in edge:                      # an edge of the doorway hole has no faces left
            edge[key].use_edge_sharp = True
    for key in f.seam:
        if key in edge:
            edge[key].use_seam = True
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .72
    me.materials.append(mat)
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    print(f'{name}: {len(me.vertices)} points, {len(me.polygons)} faces, {tris} triangles')
    if 'clay' in ARGS:
        mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.87, .66, .42, 1)
        bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, name + '.glb'), use_selection=True, export_format='GLB', export_yup=True)
        return

    # UVs: straight strips come from the lathe; everything else is unwrapped between its seams.
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    bm = bmesh.from_edit_mesh(me)
    bm.faces.ensure_lookup_table()
    uvl = bm.loops.layers.uv.verify()
    for el in list(bm.verts) + list(bm.edges) + list(bm.faces):
        el.select = False
    for face, q in zip(bm.faces, f.F):
        if q['uv']:
            for loop, uv in zip(face.loops, q['uv']):
                loop[uvl].uv = uv
        else:
            face.select_set(True)
    bm.select_flush_mode()
    bmesh.update_edit_mesh(me)
    bpy.ops.uv.unwrap(method='ANGLE_BASED', fill_holes=True, correct_aspect=True, margin=.001)
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bm = bmesh.from_edit_mesh(me)
    bm.faces.ensure_lookup_table()
    uvl = bm.loops.layers.uv.verify()
    groups = islands_of(bm, uvl)
    for group in groups:
        w = min(f.F[face.index]['weight'] for face in group)
        loops = [l for face in group for l in face.loops]
        cx = sum(l[uvl].uv.x for l in loops) / len(loops)
        cy = sum(l[uvl].uv.y for l in loops) / len(loops)
        for l in loops:
            l[uvl].uv = (cx + (l[uvl].uv.x - cx) * w, cy + (l[uvl].uv.y - cy) * w)
    bmesh.update_edit_mesh(me)
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=.007, shape_method='CONCAVE')
    bpy.ops.mesh.mark_seam(clear=True)
    bpy.ops.uv.seams_from_islands()
    bpy.ops.object.mode_set(mode='OBJECT')
    print(f'{name}: {len(groups)} UV islands')

    # What paint.py needs: for every triangle its tag, UVs, paint coordinates and facing.
    me.calc_loop_triangles()
    uv = me.uv_layers.active.data
    records = []
    for tri in me.loop_triangles:
        poly = me.polygons[tri.polygon_index]
        q = f.F[poly.index]
        nx, ny, nz = poly.normal
        records.append([q['tag'], [list(uv[i].uv) for i in tri.loops], [q['loc'][i - poly.loop_start] for i in tri.loops], [nx, nz, -ny]])
    json.dump(dict(dims=DIMS, tris=records), open(os.path.join(HERE, name + '.json'), 'w'))

    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.name = 'Paint'
    mat.node_tree.nodes.active = tex
    tex.image = bpy.data.images.new(name + 'AO', width=1024, height=1024)
    if 'bake' in ARGS:
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = 96
        scene.render.bake.margin = 8
        scene.world = scene.world or bpy.data.worlds.new('World')
        scene.world.light_settings.distance = 16      # occlusion reaches a quarter of the hive
        bpy.ops.object.bake(type='AO')
        tex.image.filepath_raw = os.path.join(HERE, name + '-ao.png')
        tex.image.file_format = 'PNG'
        tex.image.save()
    ob.select_set(False)


bpy.ops.wm.read_factory_settings(use_empty=True)
make('hive', hive)
if 'clay' not in ARGS:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'forms.blend'))
