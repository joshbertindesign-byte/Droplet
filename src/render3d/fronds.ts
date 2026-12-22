import { Vector3 } from 'three';
import { Patches } from './leafPlatforms';

// Folded leaves sharing the Bramble atlas with the walkable leaf platforms.
// Model space is Y up. Each midrib follows a quadratic arc, its two wings
// cupped towards the camera. Broad tops read even when the roots are cropped.
type Point = [number, number, number];
const { sin, PI } = Math;
const pine = 0x43897b, jade = 0x72be94, sage = 0x90bc8e;

function leaf(out: Patches, start: Point, bend: Point, tip: Point, width: number, tint: number, round = false) {
  const dx = tip[0] - start[0], dy = tip[1] - start[1];
  const len = Math.hypot(dx, dy);
  out.patch('leaf', round ? 4 : 2, round ? 5 : 4, (u, v) => {
    const arc = (i: number) => (1-v)**2 * start[i] + 2*v*(1-v)*bend[i] + v*v*tip[i];
    const side = 2*u - 1;
    const profile = Math.max(0, sin(PI*v)) ** (round ? .54 : .84);
    const w = width * profile * side * (round ? .65 + v*.7 : 1);
    const cleft = round ? width*.19 * v**4 * (1-Math.abs(side)) : 0;
    return new Vector3(arc(0) + (dy*w-dx*cleft)/len, arc(1) - (dx*w+dy*cleft)/len,
      arc(2) - Math.abs(w)*.41 + w*.13);
  }, tint, (u,v) => (.54 + .36*v) * (u < .5 ? .8 : 1));
}

function blades() {
  const g = new Patches();
  leaf(g, [0,0,-7], [-48,84,-20], [-78,56,-6], 10, jade);
  leaf(g, [0,0,-6], [-6,85,-12], [36,96,-9], 11, pine);
  leaf(g, [6,0,0], [44,78,3], [78,55,12], 13, sage);
  leaf(g, [8,0,5], [-9,86,14], [-39,100,6], 15, jade);
  leaf(g, [-5,0,10], [-32,53,22], [-68,36,14], 13, pine);
  leaf(g, [1,0,15], [6,59,28], [41,70,18], 13, pine);
  return g.finish();
}

function clover() {
  const g = new Patches();
  const spray = (x: number, y: number, z: number, scale: number, tint: number) => {
    const base: Point = [x,y,z];
    g.patch('stem', 2, 4, (u,v) => new Vector3(x*v + 9*sin(PI*v) + 5*(u-.5), y*v, z-1),
      pine, u => .5+.22*sin(PI*u));
    for (const [dx,dy,dz] of [[-49,14,8],[-3,45,-7],[41,19,3],[19,-20,13]]) {
      leaf(g, base, [x+dx*.5*scale,y+(dy*.5+6)*scale,z+dz*.4],
        [x+dx*scale,y+dy*scale,z+dz], 15.5*scale,tint,true);
    }
  };
  spray(-19,60,-9,1,jade);
  spray(39,38,3,.78,sage);
  leaf(g,[0,0,10],[-12,52,19],[-49,50,21],15,pine);
  return g.finish();
}

function fern() {
  const g = new Patches();
  function plume(dir: number, size: number, z: number, tint: number) {
    const at = (t: number): Point => [dir*65*t*t*size, (155*t-67*t*t)*size, z + 7*t];
    g.patch('stem',2,7,(u,v) => {
      const [x,y,z] = at(v);
      return new Vector3(x+(u-.5)*4*(1-v),y,z);
    }, jade, () => .75);
    for (let i=1; i<=5; i++) {
      const t = .13+i*.14;
      const p = at(t);
      for (const s of [-1,1]) {
        const r = size*(1.28-.65*t);
        const dx = dir*r*(20*t + s*24*(1-t)), dy = r*(20*(1-t)-s*18*t);
        leaf(g,p,[p[0]+dx*.65,p[1]+dy*.5+6,p[2]+3],
          [p[0]+dx,p[1]+dy,p[2]+s*4],8*r,tint);
      }
    }
    leaf(g,at(.91),[dir*68*size,94*size,z+7],[dir*82*size,86*size,z+4],6*size,tint);
  }
  plume(1,1,-8,jade);
  plume(-1,.8,6,pine);
  return g.finish();
}

export const frondModels = [blades, clover, fern];
