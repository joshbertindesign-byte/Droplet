import { type Mesh, Vector3 } from 'three';
import { restore, sample, simulate, spawn } from '../../assets/DewLab/engine.mjs';
import baked from './frondDew.json';

const settings = { rate: .85, gravity: 1, adhesion: 1, size: 3.4 };
const routes = baked.map(paths => restore({ version: 1, paths, settings, material: 'leaf' }).paths);
export type Bead = (x: number, y: number, z: number, radius: number, stretch: number) => void;
const point = new Vector3();

/** Share the mesh-local drainage paths. Each placement owns only its clock state. */
export class FrondDew {
  private paths;
  private states;

  constructor(kind: number, seed: number) {
    this.paths = routes[kind];
    this.states = spawn(this.paths, seed);
    simulate(this.paths, this.states, settings, 'leaf', (seed % 37) / 10);
  }

  draw(mesh: Mesh, dt: number, bead: Bead) {
    simulate(this.paths, this.states, settings, 'leaf', Math.min(.1, dt));
    const { position, scale } = mesh;
    for (const [i, state] of this.states.entries()) {
      const { phase, progress: t, variation } = state;
      if (phase === 4) continue; // The landing and splash are below the crop.
      const path = this.paths[i];
      const radius = settings.size * variation;
      const size = phase === 0 ? radius*Math.sqrt(t) : radius;
      let stretch = 1;
      if (phase === 0) point.copy(path.points[0]);
      else if (phase === 1) {
        sample(path, t*t*(2-t), point);
        stretch += .08*Math.sin(Math.PI*t);
      } else {
        point.copy(path.points.at(-1));
        const hanging = phase === 2;
        point.y -= hanging ? 1.32*radius*t*t : 1.32*radius + (path.fall-.67*radius)*t*t;
        stretch += hanging ? .34*t*t : .34+.2*Math.sin(Math.PI*t);
      }
      // Keep the billboard just clear of the folded surface. Signed scale
      // mirrors routes together with the plant, including during retraction.
      point.y += size*.65;
      point.z += size;
      point.multiply(scale).applyQuaternion(mesh.quaternion).add(position);
      bead(point.x, point.y, point.z, size*scale.y, stretch);
    }
  }
}
