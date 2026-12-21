import { Group } from 'three';
import { TILE_BY_ID, TS, type TileMap } from '../sim/tiles';
import { estuaryReady, prop } from './views3d';

/**
 * Gate tiles drawn with the Estuary kit's gate (a 40 px square, one per tile,
 * bottom centred on the tile), in both views, once the kit's library is in.
 * Rebuilt when the map changes (a gate opening removes its tiles). Until then,
 * gates stay terrain pieces as before.
 */
export class GateFixtures {
  readonly group = new Group();
  private version = -1;

  get active() {
    return estuaryReady();
  }

  update(map: TileMap, depth: boolean) {
    if (!this.active) return;
    if (map.version !== this.version) {
      this.version = map.version;
      this.group.clear();
      for (let r = 0; r < map.rows; r++)
        for (let c = 0; c < map.cols; c++)
          if (TILE_BY_ID[map.tile(c, r)]?.name === 'gate') {
            // A gate is small on screen: the middle detail always suits it.
            const g = prop('Estuary:gate');
            g.position.set(c * TS + 20, -(r + 1) * TS, 0);
            this.group.add(g);
          }
    }
    // Flat: behind the characters, in front of the terrain cards. Perspective: on the activity plane.
    this.group.position.z = depth ? 0 : -200;
  }
}
