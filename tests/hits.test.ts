import { expect, it } from 'vitest';
import { Hits } from '../src/render/hits';

it('finds what is under the pointer, the last drawn on top, and closes only outside the frame', () => {
  const hits = new Hits();
  hits.frame = { x: 0, y: 0, w: 200, h: 100 };
  const log: string[] = [];
  hits.begin();
  hits.add(50, 50, 40, 40, (touch) => log.push('tile' + (touch ? ':touch' : '')), () => log.push('hover'));
  hits.add(60, 50, 10, 10, () => log.push('button'));
  expect(hits.pointer(40, 50, 'move', false)).toBeUndefined();
  expect(hits.pointer(40, 50, 'down', false)).toBeUndefined();
  expect(hits.pointer(40, 50, 'down', true)).toBeUndefined();
  hits.pointer(60, 50, 'down', false); // the button is on top of the tile
  expect(log).toEqual(['hover', 'tile', 'tile:touch', 'button']);
  expect(hits.pointer(150, 80, 'down', false)).toBeUndefined(); // the frame itself does nothing
  expect(hits.pointer(300, 50, 'down', false)).toBe('close'); // outside closes
  expect(hits.pointer(300, 50, 'move', false)).toBeUndefined(); // moving outside doesn't
  hits.begin();
  expect(hits.at(50, 50)).toBeUndefined(); // redrawn each frame
});
