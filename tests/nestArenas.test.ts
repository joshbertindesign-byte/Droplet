import { expect, it } from 'vitest';
import { createGame } from '../src/game';
import { blast, fling, strike } from '../src/game/combat';
import { makeCrate } from '../src/game/props';
import { makeZombie } from '../src/game/zombie';
import { arenaBorders, addBurrow, leaveNest, burrowsIn, regionOf, regionSystem, CALM_TIME } from '../src/game/regions';
import { emptyInput } from '../src/sim/input';
import { World } from '../src/sim/world';

const arenas = [
  ['sunny-meadow', 2], ['bramble-ridge', 3], ['stone-hollow', 3],
  ['windy-peaks', 3], ['old-quarry', 3], ['echo-cavern', 2],
  ['dripstone-depths', 2], ['roost-hollow', 3], ['nest', 2],
] as const;

it.each(arenas)('%s rotates through a fivefold pool across elevations', (id, count) => {
  const {world:w} = createGame(97);
  const st = regionOf(w,id)!;
  const seen = new Set<string>();
  let previous: number[] = [];
  for (let i=0; i<100; i++) {
    regionSystem(w,World.DT);
    const nests = burrowsIn(w,id);
    expect(nests).toHaveLength(count);
    nests.forEach((b,j) => {
      const surface = w.map.surfaces[b.data.platId - 1];
      expect(surface.y).toBe(b.y);
      expect(b.x).not.toBe(previous[j]);
      expect(b.hp).toBe(b.data.rare ? 270 : 180);
      for (const other of nests.slice(0,j)) {
        expect(other.y - b.y).toBeGreaterThanOrEqual(80);
        expect(Math.hypot(other.x-b.x,other.y-b.y)).toBeGreaterThanOrEqual(250);
      }
      seen.add(b.x+','+b.y);
    });
    previous = nests.map(b=>b.x);
    st.phase = 'calm';
    st.calmT = 0;
  }
  expect(seen.size).toBe(count * 5);
  expect(burrowsIn(w,id).every(b=>b.flags.hittable && b.data.destructible)).toBe(true);
});

it('keeps every possible nest clear of crate homes and inside its arena', () => {
  const { world } = createGame();
  const crates = world.ents.filter(e => e.kind === 'crate');
  for (const [id] of arenas) {
    const { def } = regionOf(world,id)!;
    for (const [x,y] of def.nests!.flat()) {
      const label = id + ' ' + x + ',' + y;
      expect(x >= def.x0 && x < def.x1 && y >= def.y0 && y <= def.y1, label).toBe(true);
      expect(crates.some(c => c.y === y && Math.abs(c.x - x) < c.hw + 44), label).toBe(false);
    }
  }
});

it('marks both limits of every arena, including elevated and shared boundaries', () => {
  const { world } = createGame();
  const posts = arenaBorders(world);
  expect(posts).toHaveLength(arenas.length * 2);
  expect(posts.find(p => p.x === 5100)?.y).toBe(600);
  for (const [id] of arenas) {
    const { def } = regionOf(world,id)!;
    const ends = posts.filter(p => p.name === def.name);
    expect(ends.map(p => p.x)).toEqual([def.x0, def.x1]);
    for (const p of ends) expect(p.y > p.top && p.y <= def.y1).toBe(true);
  }
});

it.each(arenas)('%s rewards the last destruction only and resets after calm', (id, count) => {
  const { world: w, playerId } = createGame(42);
  w.step();
  const st = regionOf(w,id)!;
  const targets = burrowsIn(w,id);
  const chests = () => w.ents.filter(e=>e.kind==='chest' && e.data.owner===playerId);
  for (const b of targets) {
    expect(chests()).toHaveLength(0);
    strike(w,b,b.hp,undefined,20,playerId);
    w.step();
  }
  expect(st.phase).toBe('calm');
  expect(chests()).toHaveLength(1);
  st.calmT = 0;
  w.step();
  expect(st.phase).toBe('active');
  expect(burrowsIn(w,id).filter(b=>b.flags.hittable)).toHaveLength(count);
});

function trial(cls = 'lucha') {
  const {world:w, playerId} = createGame(43, {
    id:'trial', name:'Trial', grid: [...Array(7).fill('.'.repeat(32)), '#'.repeat(32)].join('\n'),
    start: {x:300,y:280}, zones:[{id:'field',name:'Field',x0:0,x1:1120,y0:0,y1:320,
      types:['zombie'], nests:[[[500,280]], [[900,160]]]}], ledges:[{x:800,y:160,w:200}],
  }, cls);
  const p = w.get(playerId)!;
  p.data.inv = 999;
  w.step();
  const [nest, upper] = burrowsIn(w,'field');
  return {w,p,nest,upper};
}

it('lets a crate sit on a nest without plugging it and leaves spawned monsters alive after destruction', () => {
  const {w,p,nest,upper} = trial();
  makeCrate(w,nest.x,nest.y);
  for (let i=0; i<140; i++) w.step();
  const brood = w.get(nest.data.brood[0])!;
  expect(brood).toBeDefined();
  expect(nest.data.plugId).toBe(0);
  strike(w,nest,nest.hp,undefined,20,p.id);
  w.step();
  expect(w.get(brood.id)?.hp).toBeGreaterThan(0);
  expect(nest.flags.hittable).toBe(false);
  p.x = 1200;
  w.step();
  p.x = 300;
  w.step();
  expect(nest.data.state).toBe('sealed');
  expect(w.ents.some(e=>e.kind==='chest')).toBe(false);
  strike(w,upper,upper.hp,undefined,20,p.id);
  w.step();
  const st = regionOf(w,'field')!;
  expect(st.phase).toBe('calm');
  expect(st.calmT).toBe(CALM_TIME);
  w.step();
  expect(w.ents.filter(e=>e.kind==='chest' && e.data.owner===p.id)).toHaveLength(1);
  st.calmT = 0;
  w.step();
  expect(burrowsIn(w,'field').every(b=>b.flags.hittable && b.hp===b.maxHp)).toBe(true);
});

it('rebounds flying crates, scales damage with momentum and accepts slams', () => {
  const {w,p,nest} = trial();
  const hit = (speed:number) => {
    const c = makeCrate(w,445,280);
    fling(c,speed,0,1,1);
    const before = nest.hp;
    w.step();
    expect(c.vx).toBeLessThan(0);
    c.gone = true;
    return before - nest.hp;
  };
  const light = hit(250);
  expect(light).toBeGreaterThan(0);
  expect(hit(400)).toBeGreaterThan(light);
  const hp = nest.hp;
  blast(w,500,280,120,.25,400,{by:p.id});
  expect(nest.hp).toBeLessThan(hp);
  expect(nest.vx).toBe(0);
});

it('takes a direct chop without moving or losing its open state', () => {
  const {w,p,nest} = trial();
  p.x = 450;
  const input = emptyInput();
  input.pressed.action = true;
  w.step(new Map([[p.id,input]]));
  expect(nest.hp).toBeLessThan(nest.maxHp);
  expect(nest.data.state).toBe('open');
  expect(nest.vx).toBe(0);
});

it('reflects a Pirate low shot without letting it skewer the nest', () => {
  const {w,p,nest} = trial('pirate');
  p.data.skills.spikes = 1;
  for(let i=0;i<16;i++) w.step(new Map([[p.id,{...emptyInput(),action:true,down:true}]]));
  for(let i=0;i<32 && nest.hp===nest.maxHp;i++) w.step(new Map([[p.id,{...emptyInput(),down:true}]]));
  expect(nest.hp).toBeLessThan(nest.maxHp);
  expect(nest.heldBy).toBe(0);
  expect(w.ents.find(e=>e.kind==='ball')?.vx).toBeLessThan(0);
});

it('a bee rebounds from a nest and credits the keeper', () => {
  const {w,p,nest} = trial('bee');
  const input = emptyInput();
  input.pressed.action = true;
  w.step(new Map([[p.id,input]]));
  w.step(new Map([[p.id,input]]));
  const bee = w.get(p.data.carry)!;
  for (let i=0;i<10;i++) w.step(new Map([[p.id,{...emptyInput(),ax:1}]]));
  w.step(new Map([[p.id,{...input,ax:1}]]));
  for (let i=0;i<20 && nest.hp===nest.maxHp;i++) w.step(new Map());
  expect(nest.hp).toBeLessThan(nest.maxHp);
  expect(nest.data.hitBy).toContain(p.id);
  expect(bee.vy).toBeLessThan(-250); // A glancing hit sends it back up.
});

it.each(['patrol', 'Dive Bomb'])('deals 9 nest damage on a %s hit', attack => {
  const { w, p, nest } = trial('bee');
  const input = emptyInput();
  input.pressed.action = true;
  w.step(new Map([[p.id, input]])); // Place the hive.
  w.step(new Map([[p.id, input]])); // Take a bee.
  if (attack === 'patrol') {
    p.x = nest.x - 56;
    w.step(new Map([[p.id, input]]));
  } else {
    p.data.skills.divebomb = 1;
    p.x = nest.x - 140; // Land within shockwave range and clear of a direct hit.
    w.step(new Map([[p.id, { ...input, down: true, ax: 1 }]]));
  }
  for (let i = 0; i < 20 && nest.hp === nest.maxHp; i++) w.step(new Map());
  expect(nest.maxHp - nest.hp).toBe(9);
  expect(nest.data.hitBy).toContain(p.id);
});

it('a monster thrown into its own nest ricochets instead of being consumed', () => {
  const {w,p,nest} = trial();
  for (let i=0;i<175;i++) w.step();
  const z = w.get(nest.data.brood[0])!;
  Object.assign(z,{x:445,y:280,thrower:p.id,throwerT:2});
  fling(z,600,0,1,1);
  w.step();
  expect(z.gone).toBe(false);
  expect(z.vx).toBeLessThan(0);
  expect(nest.hp).toBeLessThan(nest.maxHp);
  expect(nest.data.state).toBe('open');
});

it('keeps percentage damage fixed as nest health rises', () => {
  const {w,p,nest} = trial('pirate');
  blast(w,nest.x,nest.y,100,.25,300,{by:p.id});
  expect(nest.maxHp - nest.hp).toBe(15);
  expect(nest.hp).toBeGreaterThan(150);
});

it('shows ground monsters emerging before a physical jump away from the nest', () => {
  const {w,nest} = trial();
  while (!nest.data.brood.length && w.tick < 150) w.step();
  const z = w.get(nest.data.brood[0])!;
  expect(z.spawn).toBeGreaterThan(0);
  expect([z.x,z.y]).toEqual([nest.x,nest.y]);
  for (let i=0;i<50 && z.spawn>0;i++) w.step();
  expect(z.vy).toBeLessThan(0);
  expect(z.flying).toBe(0);
  for (let i=0;i<90 && !z.onGround;i++) w.step();
  expect(z.onGround).toBe(true);
  expect(Math.abs(z.x-nest.x)).toBeGreaterThan(150);
  expect(z.x).toBeGreaterThan(0);
  expect(z.x).toBeLessThan(1120);
});

it('routes bats to separate roosts even if they spawn together', () => {
  const {w,nest,upper} = trial();
  const r = regionOf(w,'field')!.def;
  r.roosts = [{x:540,y:100},{x:250,y:100},{x:880,y:100}];
  nest.data.type = upper.data.type = 'bat';
  nest.data.spawnT = upper.data.spawnT = 0;
  w.step();
  const bats = w.ents.filter(m=>m.kind==='bat');
  expect(bats).toHaveLength(2);
  expect(bats[0].data.roostX).not.toBe(bats[1].data.roostX);
});

it('finds a landing inside the arena from every authored nest site', () => {
  const misses: string[] = [];
  for (const [id] of arenas) {
    const {world:w,playerId} = createGame(12);
    const r = regionOf(w,id)!.def;
    if (!r.types.includes('zombie')) continue;
    w.get(playerId)!.x = (r.x0+r.x1)/2;
    w.step();
    for (const [x,y] of r.nests!.flat()) {
      const surface = w.map.surfaces.find(s => s.y===y && x>=s.x && x<s.x+s.w)!;
      const nest = addBurrow(w,id,x,surface,false);
      nest.data.destructible = true;
      for (const big of [false,true]) {
        const z = makeZombie(w,x,y,big);
        z.data.burrow = nest.id;
        z.spawn = 0;
        leaveNest(w,z);
        for (let i=0;i<90 && !z.onGround;i++) w.move(z);
        if (!z.onGround || Math.abs(z.x-x)<100 || z.x<r.x0 || z.x>=r.x1)
          misses.push(id+' '+x+' '+(big?'big':'small'));
        z.gone = true;
      }
      nest.gone = true;
    }
  }
  expect(misses).toEqual([]);
});
