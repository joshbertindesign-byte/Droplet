import { describe, expect, it } from 'vitest';
import { Mesh, Vector3 } from 'three';
import { RingRopes } from '../src/render3d/ringRopes';

describe('3D wrestling ropes', () => {
  it('bows just the cords, keeps the posts anchored and resets pooled meshes', () => {
    const ropes = new RingRopes();
    ropes.show(200, 280, 1, true, 50);
    ropes.show(40, 280, -1, false);
    const [moving, still] = ropes.group.children as Mesh[];
    expect(moving.geometry).toBe(still.geometry);
    const pos = moving.geometry.attributes.position;
    const a = new Vector3();
    const b = new Vector3();
    let maxBend = 0;
    let maxPostMotion = 0;
    for (let i = 0; i < pos.count; i++) {
      moving.getVertexPosition(i, a);
      still.getVertexPosition(i, b);
      maxBend = Math.max(maxBend, a.x - b.x);
      if (Math.abs(b.z) >= 39) maxPostMotion = Math.max(maxPostMotion, a.distanceTo(b));
    }
    expect(maxBend).toBeCloseTo(50);
    expect(maxPostMotion).toBe(0);
    ropes.begin();
    ropes.show(100, 280, -1, true, -8);
    expect(moving.morphTargetInfluences?.[0]).toBe(-8);
    expect(still.visible).toBe(false);
    ropes.begin();
    ropes.show(100, 280, 1, true);
    expect(moving.morphTargetInfluences?.[0]).toBe(0);
  });
});
