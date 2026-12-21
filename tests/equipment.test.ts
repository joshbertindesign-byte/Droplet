import { describe, expect, it } from 'vitest';
import { COSTUME, EQUIPMENT, equipmentFiles, wornBy } from '../src/render3d/equipment';
import { isModelFile } from '../src/render3d/models';

describe('worn equipment', () => {
  it('dresses each class in its costume, and Elder in his kit with no hat', () => {
    expect(wornBy('lucha')).toEqual(['hat.luchador']);
    expect(wornBy('pirate')).toEqual(['hat.pirate']);
    expect(wornBy('bee')).toEqual(['hat.beekeeper']);
    expect(wornBy('elder')).toEqual(['elder']);
  });
  it('wears one thing per slot: a new hat replaces the hat (the mask counts as headgear)', () => {
    expect(wornBy('lucha', ['hat.pirate'])).toEqual(['hat.pirate']);
    expect(wornBy('elder', ['hat.beekeeper']).sort()).toEqual(['elder', 'hat.beekeeper']);
  });
  it('only names model files that exist', () => {
    for (const cls of Object.keys(COSTUME)) for (const f of equipmentFiles(wornBy(cls))) expect(isModelFile(f), f).toBe(true);
    for (const [id, eq] of Object.entries(EQUIPMENT)) expect(isModelFile(eq.file), id).toBe(true);
    expect(isModelFile('player')).toBe(true);
  });
});
