import { describe, expect, it } from 'vitest';
import { HAT_LEVELS, HATS } from '../src/content/gear';
import { makeHat } from '../src/game/gear';
import { COSTUME, EQUIPMENT, equipmentFiles, hatId, wornBy } from '../src/render3d/equipment';
import { isModelFile } from '../src/render3d/models';

describe('worn equipment', () => {
  it('dresses each class in its costume, and Elder in his kit with no hat', () => {
    expect(wornBy('lucha')).toEqual(['hat.lucha1']);
    expect(wornBy('pirate')).toEqual(['hat.pirate1']);
    expect(wornBy('bee')).toEqual(['hat.bee1']);
    expect(wornBy('elder')).toEqual(['elder']);
  });
  it('wears one thing per slot: a new hat replaces the hat (the mask counts as headgear)', () => {
    expect(wornBy('lucha', ['hat.pirate3'])).toEqual(['hat.pirate3']);
    expect(wornBy('elder', ['hat.bee2']).sort()).toEqual(['elder', 'hat.bee2']);
    expect(wornBy('pirate', [], ['hat'])).toEqual([]);
  });
  it('has a model for every hat on the ladder, for every class with hats', () => {
    for (const [cls, names] of Object.entries(HATS)) {
      expect(names.length, cls).toBe(HAT_LEVELS.length);
      names.forEach((_, i) => {
        const hat = makeHat(cls, i + 1);
        expect(hatId(hat.look), hat.name).toBe(`hat.${cls}${i + 1}`);
        expect(isModelFile(EQUIPMENT[hatId(hat.look)!].file), hat.name).toBe(true);
      });
    }
  });
  it('only names model files that exist', () => {
    for (const cls of Object.keys(COSTUME)) for (const f of equipmentFiles(wornBy(cls))) expect(isModelFile(f), f).toBe(true);
    for (const [id, eq] of Object.entries(EQUIPMENT)) expect(isModelFile(eq.file), id).toBe(true);
    expect(isModelFile('player')).toBe(true);
  });
});
