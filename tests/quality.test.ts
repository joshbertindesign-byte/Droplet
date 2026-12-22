import { expect, it, vi } from 'vitest';
import { AdaptiveQuality } from '../src/render/quality';

it('suspends adaptive scaling in Low and restores the previous quality', () => {
  const q = new AdaptiveQuality(3);
  const changed = q.onChange = vi.fn();
  for (let i = 0; i < 300; i++) q.frame(1/60);
  expect(q.scale).toBe(1.25);
  q.setLow(true);
  for (let i = 0; i < 600; i++) {
    q.setLow(true);
    q.frame(1/60);
  }
  expect(q.scale).toBe(.8);
  q.setLow(false);
  expect(q.scale).toBe(1.25);
  expect(changed).toHaveBeenCalledTimes(3);
});

it('honors an explicit resolution pin in either mode', () => {
  const q = new AdaptiveQuality(2, .75);
  q.setLow(true);
  expect(q.scale).toBe(.75);
  q.setLow(false);
  expect(q.scale).toBe(.75);
});
