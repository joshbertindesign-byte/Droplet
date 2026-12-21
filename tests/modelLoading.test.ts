import { expect, it, vi } from 'vitest';
import { DEPLOYABLE_MODELS, NEEDS3D, VIEWS3D } from '../src/render3d/views3d';
import { Scene3D } from '../src/render3d/scene3d';
import { request } from '../src/render3d/models';
import { VIEWS, type ViewContext } from '../src/render/views';
import '../src/render/monsterviews';
import '../src/render/worldviews';
import '../src/render/questviews';
import type { Entity } from '../src/sim/entity';

vi.mock('../src/render3d/garden', () => ({}));
vi.mock('../src/render3d/models', async importOriginal => ({
  ...await importOriginal<typeof import('../src/render3d/models')>(),
  ready: () => false,
  request: vi.fn(),
}));

it('has a 3D view for every registered Pixi entity', () => {
  expect(Object.keys(VIEWS3D)).toEqual(expect.arrayContaining(Object.keys(VIEWS)));
});

it.each([
  ['hive', 'hive', 'ring'],
  ['bee', 'body', 'bar'],
  ['ball', 'ball', 'bar'],
])('keeps %s art hidden while loading without hiding overlays', (kind, body, overlay) => {
  const e = { kind, data: {} } as Entity;
  const view = VIEWS[kind](e, {} as ViewContext);
  const parts = view as unknown as Record<string, { renderable: boolean }>;
  const scene = { views: new Map() } as unknown as Scene3D;
  Scene3D.prototype.sync.call(scene, e, view, 0, 0, 0, 0);
  expect(parts[body].renderable).toBe(false);
  expect(parts[overlay].renderable).toBe(true);
  for (const name of NEEDS3D[kind](e)) {
    expect(DEPLOYABLE_MODELS).toContain(name);
    expect(request).toHaveBeenCalledWith(name);
  }
});
