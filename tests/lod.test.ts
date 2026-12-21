import { describe, expect, it } from 'vitest';
import { chooseLevel, ESTUARY_DETAIL, GROVE_DETAIL } from '../src/render3d/lod';

describe('detail levels by plane', () => {
  it('the activity plane uses near or middle detail, never the far cards', () => {
    expect(chooseLevel(GROVE_DETAIL, 'activity', 400, 0, -1)).toBe(0);
    expect(chooseLevel(GROVE_DETAIL, 'activity', 120, 0, -1)).toBe(1);
    expect(chooseLevel(GROVE_DETAIL, 'activity', 20, 0, -1)).toBe(1);
  });
  it('the back rows use middle detail, or far cards when small', () => {
    expect(chooseLevel(GROVE_DETAIL, 'back', 400, 0, -1)).toBe(1);
    expect(chooseLevel(GROVE_DETAIL, 'back', 120, 0, -1)).toBe(1);
    expect(chooseLevel(GROVE_DETAIL, 'back', 40, 0, -1)).toBe(2);
  });
  it('the far row uses cards, except when the camera looks down steeply', () => {
    expect(chooseLevel(GROVE_DETAIL, 'far', 300, 15, -1)).toBe(2);
    expect(chooseLevel(GROVE_DETAIL, 'far', 300, 40, -1)).toBe(1);
    // A margin around the angle limit: cards stay until 31° once shown, come back below 26°.
    expect(chooseLevel(GROVE_DETAIL, 'far', 300, 28, 2)).toBe(2);
    expect(chooseLevel(GROVE_DETAIL, 'far', 300, 28, 1)).toBe(1);
  });
  it("keeps a margin around each kit's size thresholds", () => {
    expect(chooseLevel(GROVE_DETAIL, 'activity', 170, 0, 0)).toBe(0);
    expect(chooseLevel(GROVE_DETAIL, 'activity', 170, 0, 1)).toBe(1);
    expect(chooseLevel(ESTUARY_DETAIL, 'activity', 115, 0, 0)).toBe(0);
    expect(chooseLevel(ESTUARY_DETAIL, 'activity', 115, 0, 1)).toBe(1);
  });
});
