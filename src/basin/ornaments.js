import * as T from 'three';

// Lay each cross-section on the same triangle and blend weights as the mask.
export function ornaments(shell) {
  const { attributes: a, index } = shell.geometry;
  const uv = (i) => new T.Vector3(a.uv.getX(i) * 2048, a.uv.getY(i) * 1024, 0);
  const triangles = [];
  for (let i = 0; i < index.count; i += 3) {
    const ids = [...index.array.slice(i, i + 3)];
    triangles.push({ ids, tri: new T.Triangle(...ids.map(uv)) });
  }
  const pos = [],
    joints = [],
    weights = [],
    colors = [],
    faces = [];
  function vertex(x, y, height, color) {
    const p = new T.Vector3(x, y, 0),
      b = new T.Vector3();
    for (const { tri, ids } of triangles) {
      if (!tri.getBarycoord(p, b) || Math.min(b.x, b.y, b.z) < -1e-5) continue;
      const v = new T.Vector3(),
        n = new T.Vector3(),
        mix = new Map();
      ids.forEach((i, k) => {
        const f = b.getComponent(k);
        v.addScaledVector(new T.Vector3().fromBufferAttribute(a.position, i), f);
        n.addScaledVector(new T.Vector3().fromBufferAttribute(a.normal, i), f);
        for (let j = 0; j < 4; j++) {
          const id = a.skinIndex.getComponent(i, j);
          mix.set(id, (mix.get(id) || 0) + f * a.skinWeight.getComponent(i, j));
        }
      });
      let ranked = [...mix].sort((a, b) => b[1] - a[1]);
      for (let j = 0; j < 4; j++) {
        joints.push(ranked[j]?.[0] || 0);
        weights.push(ranked[j]?.[1] || 0);
      }
      pos.push(...v.addScaledVector(n.normalize(), height).toArray());
      colors.push(...new T.Color(color).toArray());
      return pos.length / 3 - 1;
    }
    throw Error('Outside mask UV ' + [x, y]);
  }
  function bridge(a, b) {
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      faces.push(a[j], a[k], b[j], b[j], a[k], b[k]);
    }
  }
  const wine = 0x691438,
    bronze = 0xb94310,
    honey = 0xff9812,
    gold = 0xffce25,
    light = 0xffed82;
  // Closed, tapered feather profiles. The last sections lift clear of the cloth.
  function blade(side, rows) {
    let prev;
    for (const [x, top, bottom, h] of rows) {
      const tip = x === rows.at(-1)[0];
      const ring = [
        [0, 0, wine],
        [0, 0.57, bronze],
        [0.13, 0.85, light],
        [0.38, 1, gold],
        [0.83, 0.84, honey],
        [1, 0.57, bronze],
        [1, 0, wine],
      ].map(([t, z, c]) =>
        vertex(
          1024 + side * (x - 1024),
          top + t * (bottom - top),
          0.006 + (tip ? 0.84 + 0.16 * z : z) * h + Math.max(0, h - 0.14) * 0.34,
          c,
        ),
      );
      if (prev) bridge(prev, ring);
      if (!prev || rows.at(-1)[0] === x) for (let j = 1; j < ring.length - 1; j++) faces.push(ring[0], ring[j], ring[j + 1]);
      prev = ring;
    }
  }
  for (const s of [-1, 1]) {
    blade(s, [
      [1178, 411, 480, 0.036],
      [1200, 365, 471, 0.07],
      [1250, 351, 431, 0.115],
      [1300, 323, 392, 0.15],
      [1330, 308, 352, 0.16],
      [1362, 281, 283, 0.185],
    ]);
    blade(s, [
      [1185, 443, 510, 0.05],
      [1230, 407, 486, 0.1],
      [1300, 379, 469, 0.13],
      [1370, 342, 435, 0.165],
      [1440, 308, 378, 0.17],
      [1480, 281, 339, 0.189],
      [1520, 247, 249, 0.206],
    ]);
    blade(s, [
      [1174, 489, 551, 0.037],
      [1210, 463, 514, 0.087],
      [1280, 436, 496, 0.11],
      [1350, 422, 467, 0.13],
      [1420, 397, 399, 0.17],
    ]);
    blade(s, [
      [1223, 578, 638, 0.045],
      [1275, 542, 615, 0.077],
      [1340, 514, 586, 0.09],
      [1403, 494, 496, 0.105],
    ]);
    blade(s, [
      [1368, 541, 607, 0.063],
      [1425, 518, 558, 0.094],
      [1470, 497, 519, 0.102],
      [1517, 475, 477, 0.115],
    ]);
  }
  // Raised shield, inset sapphire bezel and domed water drop.
  function jewel(shape, levels, cy) {
    let prev;
    for (const [scale, h, c] of levels) {
      const ring = shape.map(([x, y]) => vertex(1024 + x * scale, cy + (y - cy) * scale, h, c));
      if (prev) bridge(prev, ring);
      prev = ring;
    }
    const tip = vertex(1024, cy, levels.at(-1)[1] + 0.004, levels.at(-1)[2]);
    prev.forEach((i, j) => faces.push(i, prev[(j + 1) % prev.length], tip));
  }
  jewel(
    [
      [0, 312],
      [42, 366],
      [82, 419],
      [48, 466],
      [19, 501],
      [0, 550],
      [-19, 501],
      [-48, 466],
      [-82, 419],
      [-42, 366],
    ],
    [
      [1, 0.002, wine],
      [1, 0.062, bronze],
      [0.84, 0.095, light],
      [0.68, 0.101, gold],
      [0.12, 0.11, honey],
    ],
    420,
  );
  jewel(
    [
      [0, 354],
      [18, 387],
      [34, 404],
      [39, 420],
      [36, 437],
      [23, 451],
      [0, 458],
      [-23, 451],
      [-36, 437],
      [-39, 420],
      [-34, 404],
      [-18, 387],
    ],
    [
      [1, 0.096, 0x16235a],
      [1, 0.126, 0x172458],
      [0.82, 0.136, 0x1355ad],
      [0.64, 0.162, 0x19cfff],
      [0.28, 0.18, 0x99ffff],
    ],
    418,
  );
  const g = new T.BufferGeometry();
  for (const [key, data] of Object.entries({ position: pos, color: colors, skinWeight: weights }))
    g.setAttribute(key, new T.Float32BufferAttribute(data, key === 'skinWeight' ? 4 : 3));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
  g.setIndex(faces);
  g.computeVertexNormals();
  const mesh = new T.SkinnedMesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.37, metalness: 0.14 }),
  );
  mesh.name = 'Winged gold trim';
  mesh.frustumCulled = false;
  mesh.normalizeSkinWeights();
  mesh.bind(shell.skeleton, shell.bindMatrix);
  shell.add(mesh);
}
