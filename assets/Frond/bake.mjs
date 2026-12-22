import { createServer } from 'vite';
import { Mesh } from 'three';
import { bake } from '../DewLab/engine.mjs';
import { writeFile } from 'node:fs/promises';

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
try {
  const { frondModels } = await server.ssrLoadModule('/src/render3d/fronds.ts');
  const routes = frondModels.map(make => {
    const proxy = new Mesh(make());
    const surface = bake(proxy, { resolution: 160, floor: -25 });
    const paths = surface.generate(37, 18);
    // Keep high, separated crests with a clear fall below the crop.
    const free = paths.filter(p => p.landing === -25).sort((a,b) => b.points[0].y-a.points[0].y);
    const selected = free.filter(p => p === free[0] || Math.abs(p.points[0].x-free[0].points[0].x)>24).slice(0,2);
    if (!selected.length) throw Error('No clear outlet on '+make.name);
    return selected.map(p => ({
      points: p.points.map(v => v.toArray().map(x => +x.toFixed(3))), landing: p.landing,
    }));
  });
  await writeFile(new URL('../../src/render3d/frondDew.json',import.meta.url), JSON.stringify(routes)+'\n');
} finally {
  await server.close();
}
