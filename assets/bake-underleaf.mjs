// Bake only mesh-local paths. Runtime placement and detail swaps never read vertex IDs.
import { readFile, writeFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Vector3 } from 'three';

globalThis.ProgressEvent ??= class extends Event {};
const paths = {};
for (const file of ['Bramble/Bramble', 'Copse/Copse', 'Tributary/stal']) {
  const bytes = await readFile(new URL(file + '.glb', import.meta.url));
  const length = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.toString('utf8', 20, 20 + length));
  for (const m of json.meshes) for (const p of m.primitives) delete p.material;
  json.buffers[0].uri = 'data:application/octet-stream;base64,' + bytes.subarray(28 + length).toString('base64');
  const { scene } = await new GLTFLoader().parseAsync(JSON.stringify(json), '');
  scene.updateMatrixWorld();
  scene.traverse(mesh => {
    if (!mesh.isMesh || (!mesh.name.endsWith('_L0') && !file.endsWith('/stal'))) return;
    const key = file.endsWith('/stal') ? 'stal' : mesh.name.slice(0, -3);
    const { position, uv } = mesh.geometry.attributes;
    const point = i => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (key === 'stal' || key === 'toadstool') {
      let end = point(0);
      for (let i = 1; i < position.count; i++) {
        const p = point(i);
        if (key === 'stal' ? p.y < end.y : p.z > end.z) end = p;
      }
      paths[key] = [[end.clone().add(key === 'stal' ? new Vector3(0,9,0) : new Vector3(0,24,-13)), end]];
    }
    if (!['cascade','fourleaf','parasol','clover'].includes(key)) return;
    const routes = paths[key] = [];
    for (let i = 0; i < uv.count && routes.length < (key === 'fourleaf' ? 4 : 3); i++) {
      if (uv.getX(i) >= .01 || Math.abs(uv.getY(i) - (1 - 410/1024)) >= .001) continue;
      let stride = 1;
      while (uv.getX(i+stride) > uv.getX(i+stride-1)) stride++;
      const route = [];
      for (let j = i + (stride >> 1); j < position.count && uv.getX(j) < .21; j += stride) {
        route.push(point(j).add(new Vector3(0,3,4)));
        if (uv.getY(j) > .99) break;
      }
      const top = route.reduce((best, p, n) => p.y > route[best].y ? n : best, 0);
      if (route.length - top >= 3) routes.push(route.slice(top));
    }
  });
}
for (const [key, routes] of Object.entries(paths)) {
  if (!routes.length) throw Error('No paths on ' + key);
  paths[key] = routes.map(route => route.map(p => p.toArray().map(x => +x.toFixed(2))));
}
await writeFile(new URL('../src/render3d/drips.json', import.meta.url), JSON.stringify(paths, null, 0) + '\n');
