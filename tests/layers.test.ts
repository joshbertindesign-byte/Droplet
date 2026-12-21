import { describe, expect, it } from 'vitest';
import { WORLD } from '../src/content/world';
import { DEPTH } from '../src/render3d/depth';
import { DECOR_LAYER, KIND_LAYER, LAYER_NAMES, LAYERS, layerOf } from '../src/render3d/layers';

// Things players use: they must stand where what you see is where you act.
const USED = ['door', 'bank', 'altar', 'bench', 'burrow', 'hive', 'chest', 'barrel', 'key', 'pickup', 'item', 'relic', 'crate', 'sack', 'token', 'ball', 'shield'];

describe('layers', () => {
  it('run from the play plane back, in order, each further than the last', () => {
    for (let i = 1; i < LAYER_NAMES.length; i++) {
      expect(LAYERS[LAYER_NAMES[i]].depth).toBeGreaterThan(LAYERS[LAYER_NAMES[i - 1]].depth);
      expect(LAYERS[LAYER_NAMES[i]].flatZ).toBeLessThan(LAYERS[LAYER_NAMES[i - 1]].flatZ);
    }
    expect(LAYERS.play.depth).toBe(0);
  });
  it("put the back and far layers in the middle of the dressing's rows", () => {
    expect(LAYERS.back.depth).toBe((-DEPTH.nearRow.z0 - DEPTH.nearRow.z1) / 2);
    expect(LAYERS.far.depth).toBe((-DEPTH.farRow.z0 - DEPTH.farRow.z1) / 2);
  });
  it('keep everything players use on a layer where things can be used', () => {
    for (const kind of USED) expect(LAYERS[layerOf({ kind, data: {} })].use, kind).toBe(true);
    for (const [kind, layer] of Object.entries(KIND_LAYER)) if (USED.includes(kind)) expect(LAYERS[layer].use, kind).toBe(true);
  });
  it('put monster nests on the action line, where their monsters fight and a burrow is plugged', () => {
    expect(layerOf({ kind: 'burrow', data: {} })).toBe('play');
  });
  it('show text only up to the props layer: scenery, back rows and far row never do', () => {
    expect(LAYER_NAMES.filter((n) => LAYERS[n].text)).toEqual(['play', 'path', 'props']);
    expect(layerOf({ kind: 'decor', data: { t: 'sign' } })).toBe('props');
    expect(LAYERS[layerOf({ kind: 'decor', data: { t: 'sign', layer: 'back' } })].text).toBe(false);
  });
  it('give every object in the world a layer, and every layer named in the map data exists', () => {
    for (const { area } of WORLD.areas)
      for (const o of area.objects ?? []) {
        const spec = o as { kind: string; layer?: string; t?: string };
        if (spec.layer) expect(LAYER_NAMES, `${spec.kind} ${spec.t ?? ''} layer`).toContain(spec.layer);
        expect(LAYER_NAMES).toContain(layerOf({ kind: spec.kind, data: spec }));
        if (spec.kind === 'decor') expect(spec.t! in DECOR_LAYER, `scenery type ${spec.t} has a layer`).toBe(true);
      }
  });
});
