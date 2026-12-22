import { expect, it } from 'vitest';
import { Mesh, PerspectiveCamera, Vector3 } from 'three';
import { makePlayer } from '../src/game/player';
import { FrondDew } from '../src/render3d/frondDew';
import { frondModels } from '../src/render3d/fronds';
import { aimPerspective, CAMERA } from '../src/render3d/camera';
import { Foreground } from '../src/render3d/foreground';
import { TileMap } from '../src/sim/tiles';
import { World } from '../src/sim/world';

function scene(width = 1280, height = 720, fov = 35, angle = 15) {
  const map = new TileMap(['.'.repeat(120), '#'.repeat(60)+'.'.repeat(60), '#'.repeat(120)].join('\n'));
  const player = makePlayer(new World(map, 7), 1200, 40);
  const camera = new PerspectiveCamera();
  const plants = new Foreground();
  function land(i: number) {
    const ground = map.surfaces[i];
    Object.assign(player, {ground, x: ground.x+ground.w/2, y: ground.y, onGround:true});
    aimPerspective(camera,player.x-width/2,ground.y-height*.65,width,height,fov,angle);
    camera.updateMatrixWorld();
  }
  function tick(n: number) {
    for (let i=0; i<n; i++) plants.update(map,player,camera,player.y+height*.35,width,height,1/60);
  }
  land(0);
  return { plants, camera, player, land, tick };
}

it('withdraws on jumping and waits for the old floor to clear before lifting another row', () => {
  const {plants, player, land, tick} = scene();
  tick(40);
  const first = plants.group.children[0];
  expect(first).toBeDefined();
  player.onGround = false;
  tick(5);
  land(1);
  tick(2);
  expect(plants.group.children[0]).toBe(first);
  tick(5);
  expect(plants.group.visible).toBe(false);
  tick(40);
  expect(plants.group.visible).toBe(true);
  expect(plants.group.children[0]).not.toBe(first);
  player.ground = {...player.ground!, floor:false};
  tick(15);
  expect(plants.group.visible).toBe(false);
});

it.each([[1280,720,35,15],[640,360,60,45],[1800,900,12,-20],[480,800,40,0]])(
  'keeps foliage in the bottom margin at %i × %i, FOV %i, angle %i', (w,h,fov,angle) => {
    const {plants,camera,tick} = scene(w,h,fov,angle);
    tick(40);
    let highest = 0;
    const p = new Vector3();
    for (const mesh of plants.group.children as Mesh[]) {
      if (!mesh.visible) continue;
      mesh.updateMatrixWorld();
      const vertices = mesh.geometry.attributes.position;
      for (let i=0; i<vertices.count; i++) {
        p.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).project(camera);
        if (Math.abs(p.x)<=1) highest = Math.max(highest,(p.y+1)/2);
      }
    }
    expect(highest).toBeGreaterThan(w >= h ? .07 : .025);
    expect(highest).toBeLessThanOrEqual(.22);
  });

it('uses the foreground layer spread while keeping beads on the moving row', () => {
  const saved = CAMERA.spread;
  try {
    CAMERA.spread = .6;
    const { plants, tick, player } = scene(1280,720,22,15);
    tick(40);
    const mesh = plants.group.children.find(m => m.visible && Math.abs(m.position.x - 1200) < 230)!;
    const z = mesh.position.z;
    expect(z).toBeGreaterThan(CAMERA.front);
    CAMERA.spread = 1.2;
    tick(1);
    expect(mesh.position.z).toBeCloseTo(Math.min(600,z*2));
    const drops: number[] = [];
    plants.drawDew(.016, (_x,_y,z) => drops.push(z));
    expect(drops.length).toBeGreaterThan(0);
    expect(Math.min(...drops)).toBeGreaterThan(CAMERA.front);
    player.onGround = false;
    tick(14);
    plants.drawDew(.016, () => { throw Error('Invisible row emitted dew'); });
  } finally {
    CAMERA.spread = saved;
  }
});

it.each(frondModels.map((_,i)=>i))('mirrors the dew cycle with plant %i and releases a drop below the leaves', kind => {
  const dew = new FrondDew(kind, 17);
  const mesh = new Mesh(frondModels[kind]());
  let fell = false;
  for (let frame=0; frame<100; frame++) {
    mesh.position.set(0,0,0);
    mesh.scale.setScalar(1);
    const local: Vector3[] = [];
    dew.draw(mesh,.06,(x,y,z)=> {
      local.push(new Vector3(x,y,z));
      if (y<0) fell = true;
    });
    mesh.position.set(86,-123,211);
    mesh.scale.set(-2,2,2);
    dew.draw(mesh,0,(x,y,z)=> {
      const expected = local.shift()!.multiply(mesh.scale).add(mesh.position);
      expect(new Vector3(x,y,z).distanceTo(expected)).toBeLessThan(.001);
    });
    expect(local).toHaveLength(0);
  }
  expect(fell).toBe(true);
});
