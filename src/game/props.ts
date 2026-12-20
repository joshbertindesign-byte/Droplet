import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';

/**
 * A wooden crate. It has no behaviour of its own: the shared physics moves it,
 * and its flags let any class grab it, throw it, stand on it or knock it about.
 * This is the template for every future field object.
 */
export function makeCrate(w: World, x: number, y: number): Entity {
  return w.add('crate', x, y, {
    hw: 20,
    h: 40,
    mass: 2,
    bounce: 0.2,
    flags: { grabbable: true, standable: true, heavy: true, plug: true },
  });
}
