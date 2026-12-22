import { expect, test } from 'vitest';
import { ADVENTURE_SLOTS, GEAR_TIERS } from '../src/content/gear';
import { makeGear } from '../src/game/gear';
import { adventureArt, PendantSwing } from '../src/render/adventure';

test('shared gear gets a distinct portrait and wearable per crafting recipe', () => {
  const ids = new Set<string>();
  for (const slot of Object.keys(ADVENTURE_SLOTS)) {
    for (const tier of GEAR_TIERS.keys()) {
      const id = adventureArt(makeGear(tier, slot, 'any'));
      expect(id).toBeTruthy();
      expect(id).toBe(adventureArt({ slot, tier }));
      ids.add(id!);
    }
  }
  expect(ids.size).toBe(6);
  expect(ids.has('batWings')).toBe(false);
});

test('the quest reward replaces the cape, including on older saves', () => {
  expect(adventureArt({ slot: 'back', name: 'Bat Wings' })).toBe('batWings');
  expect(adventureArt({ slot: 'back', look: 'batWings' })).toBe('batWings');
  expect(adventureArt({ slot: 'back', tier: 3 })).toBeUndefined();
});

test('pendants trail acceleration, swing on turns and settle at rest', () => {
  for (const fps of [30, 60, 120]) {
    const swing = new PendantSwing();
    const step = (vx: number) => swing.update(1 / fps, vx, Math.sign(vx) || 1, 0);
    expect(step(0)).toBe(0);
    expect(step(300)).toBeLessThan(0);
    for (let i = 0; i < fps; i++) step(300);
    expect(step(-300)).toBeLessThan(-.14);
    for (let i = 0; i < 2 * fps; i++) expect(Math.abs(step(0))).toBeLessThanOrEqual(.55);
    expect(step(0)).toBeCloseTo(0, 2);
  }
});
