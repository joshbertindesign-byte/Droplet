import { PENNON } from './render3d/arenaFlags';
import { loadSky } from './render3d/sky3d';
import { loadModels, request } from './render3d/models';
import { SPIKE_MODELS } from './render3d/spikes3d';
import { DEPLOYABLE_MODELS, dropletNeeds, LOOT_MODELS, needsIn } from './render3d/views3d';
import { loadUiArt } from './render/uiart';
import { Application } from 'pixi.js';
import { InputSource } from './client/input';
import { lockPage, TouchControls } from './client/touch';
import { CameraPanel } from './client/camerapanel';
import { menuPointer } from './client/menupointer';
import { chooseCharacter } from './client/characters';
import { createGame } from './game';
import { createPhysicsTest } from './game/physicsTest';
import { heatPause } from './game/showstopper';
import { createGrapplerTest } from './game/grapplerTest';
import { spawn } from './game/registry';
import { zones } from './game/towns';
import { loadArt } from './render/art';
import { loadEffects } from './render/fx';
import { Renderer } from './render/renderer';
import { World } from './sim/world';
import { MENUS } from './render/menus';
import { LoadingScreen } from './client/loading';

async function boot() {
  const params = new URLSearchParams(location.search);
  const test = params.get('test');
  // Spawn offsets from each zone's left boundary and bottom, including stitched rooms.
  const arena = new Map<string, [string, number, number, 1 | -1]>([
    ['meadow', ['sunny-meadow', 1450, 60, -1]],
    ['ridge', ['bramble-ridge', 60, 20, 1]],
    ['hollow', ['stone-hollow', 90, 40, 1]],
    ['peaks', ['windy-peaks', 70, 160, 1]],
    ['quarry', ['old-quarry', 65, 40, 1]],
    ['echo', ['echo-cavern', 2290, 20, -1]],
    ['depths', ['dripstone-depths', 120, 20, 1]],
    ['roost', ['roost-hollow', 2290, 20, -1]],
    ['nest', ['nest', 120, 20, 1]],
  ]).get(test ?? '');
  const practice = test === 'physics' ? createPhysicsTest :
    test === 'grappler' || test === 'showstopper' || test === 'luchador' ? () => createGrapplerTest(test) : null;
  const cls = params.get('class');
  const { world, playerId } = arena ? createGame(Date.now() >>> 0, undefined,
    cls === 'pirate' || cls === 'bee' ? cls : 'lucha') : practice ? practice() : await chooseCharacter();
  if (arena) {
    // Disposable characters use the actual stitched map and never touch save slots.
    const p = world.get(playerId)!;
    const [id, dx, dy, face] = arena;
    const zone = zones(world).find(z => z.id === id)!;
    p.x = p.px = zone.x0 + dx;
    p.y = p.py = zone.y1 - dy;
    p.face = face;
    document.title = zone.name + ' · Droplet';
    window.addEventListener('keydown', e => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'KeyR') location.reload();
      if (e.code === 'KeyC') {
        params.set('class', cls === 'pirate' ? 'bee' : cls === 'bee' ? 'lucha' : 'pirate');
        location.search = params.toString();
      }
    });
  }
  // The painted loading screen, first thing, until the game's ready to draw.
  const loading = new LoadingScreen();
  document.body.appendChild(loading.root);
  // The game fills a full-screen box, not the window: launched from an iPhone's Home
  // Screen, the page runs under the status bar but window.innerHeight comes up short
  // by about that much, which left a strip of page showing at the bottom.
  const box = document.createElement('div');
  box.id = 'game';
  document.body.appendChild(box);
  const app = new Application();
  await app.init({
    resizeTo: box,
    backgroundAlpha: 0,
    // The 2D overlay doesn't need antialiasing on phones (the renderer sets its resolution).
    antialias: !matchMedia('(pointer: coarse)').matches,
    autoDensity: true,
    resolution: 1,
  });
  box.appendChild(app.canvas);
  // Pixi only re-measures on window resize; also follow the box (rotation, toolbars, Home Screen quirks).
  new ResizeObserver(() => app.resize()).observe(box);
  addEventListener('orientationchange', () => setTimeout(() => app.resize(), 300));

  const me = world.get(playerId)!;
  const start = [...new Set([...dropletNeeds(me.data.cls), ...DEPLOYABLE_MODELS, ...SPIKE_MODELS, PENNON, ...needsIn(world.ents, me.x - 1400, me.y - 900, me.x + 1400, me.y + 600)])];
  // Progress: each start model counts one, and the 2D art, sky and UI art one each.
  let done = 0;
  const total = start.length + 3;
  const step = <T>(p: Promise<T>) => p.then((v) => (loading.set(++done / total), v));
  loading.set(0);
  const [art] = await Promise.all([step(Promise.all([loadArt(), loadEffects()]).then(([art]) => art)), step(loadSky()), loadModels(start, () => loading.set(++done / total)), step(loadUiArt())]);
  const renderer = new Renderer(app, world, art, playerId);
  // The 3D world goes underneath; Pixi's transparent canvas (HUD, menus, effects) stays on top.
  box.insertBefore(renderer.scene3d.canvas, app.canvas);
  if (practice) {
    const label = test === 'physics' ? 'Ricochet room' : test === 'showstopper' ? 'Showstopper practice' : test === 'luchador' ? 'Luchador practice' : 'Grappler practice';
    document.title = label + ' · Droplet';
    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:7px 12px;border-radius:16px;background:#102030e6;color:white;font:600 13px system-ui;white-space:nowrap';
    const hints = document.createElement('span');
    const positionBar = () => {
      hints.hidden = innerWidth < 820 || matchMedia('(pointer:coarse)').matches;
      bar.style.bottom = innerWidth < 1250 ? 'auto' : '12px';
      bar.style.top = innerWidth < 1250 ? 'max(14vh, 74px)' : 'auto';
    };
    positionBar();
    window.addEventListener('resize', positionBar);
    const refill = () => { me.data.heat = 100; me.data.heatT = me.data.skills.caliente ? heatPause(me) : 60; };
    const reset = () => location.reload();
    hints.textContent = label + '   ·   A Grab / throw   ·   ↓ A Slam   ·   D Dash   ·   S Signature';
    bar.appendChild(hints);
    for (const [label, action] of [['H  Full heat', refill], ['R  Reset', reset]] as const) {
      const button = document.createElement('button');
      button.textContent = label;
      button.style.cssText = 'border:none;border-radius:10px;padding:6px 10px;color:#152330;background:#ffe198;font:inherit;cursor:pointer';
      button.onclick = () => { action(); button.blur(); };
      bar.appendChild(button);
    }
    box.appendChild(bar);
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'KeyH') refill();
      if (e.code === 'KeyR') reset();
    });
  }
  const input = new InputSource(window);
  lockPage();
  const touch = new TouchControls(input);
  document.body.appendChild(touch.root);
  const camera = new CameraPanel();
  document.body.append(camera.pill, camera.panel);
  input.onDebug = () => renderer.debug.toggle();
  // Menus the game asks for (the bank): opened for this player only.
  const menu = renderer.menu;
  menu.send = (cmd) => input.queue(cmd);
  const openMenu = (name: string) => {
    const spec = MENUS[name];
    if (!spec) return;
    menu.show(spec);
    input.startMenu((k) => {
      const p = world.get(playerId);
      if (p) menu.key(p, k);
      if (!menu.open) input.menu = null;
    });
  };

  // Gear screen: I or the gamepad right trigger.
  input.onGear = () => openMenu('gear');

  // Skill screen: K or the gamepad Start button.
  const panel = renderer.skills;
  panel.send = (cmd) => input.queue(cmd);
  input.onSkills = () => {
    panel.toggle();
    input.menu = panel.open
      ? (k) => {
          const p = world.get(playerId);
          if (p) panel.key(p, k);
          if (!panel.open) input.menu = null;
        }
      : null;
  };

  // Mouse, touch and pen in the menus (and Bag / Skills buttons for mouse players).
  const self = () => world.get(playerId);
  menuPointer(
    app.canvas,
    () =>
      menu.open
        ? { open: true, pointer: (x, y, kind, touch) => menu.pointer(x, y, kind, touch), wheel: (dy) => self() && menu.wheel(self()!, dy) }
        : panel.open
          ? { open: true, pointer: (x, y, kind, touch) => panel.pointer(x, y, kind, touch), wheel: (dy) => self() && panel.wheel(self()!, dy) }
          : undefined,
    () => {
      // A press closed it: keys go back to the game.
      if (!menu.open && !panel.open) input.menu = null;
    },
    { bag: () => input.onGear(), skills: () => input.onSkills() },
  );

  // Fixed 60 Hz simulation, drawn at whatever rate the screen runs.
  // Scale elapsed time, keeping trajectories and collision resolution intact.
  const GAME_SPEED = 0.8;
  const STEP = World.DT;
  /**
   * At most this many simulation steps per frame. After a slow frame the game
   * catches up a little, then lets the rest go (a brief slow-down) instead of
   * running a pile of steps that make the next frame slow too.
   */
  const MAX_STEPS = 4;
  let acc = 0;
  let hitstop = 0;
  let simMs = 0;
  let frames = 0;
  let started = false;
  app.ticker.add((tk) => {
    const dt = Math.min(tk.deltaMS / 1000, 0.25);
    input.pollGamepad();
    const gameDt = dt * GAME_SPEED;
    if (hitstop > 0) hitstop -= gameDt;
    else acc += gameDt;
    const t0 = performance.now();
    let steps = 0;
    while (acc >= STEP && hitstop <= 0) {
      const controls = input.take();
      controls.view = renderer.viewBounds;
      world.step(new Map([[playerId, controls]]));
      for (const ev of world.events) {
        if (ev.t === 'hitstop') hitstop = Math.max(hitstop, ev.s);
        else if (ev.t === 'menu') {
          if (ev.player === playerId) openMenu(ev.menu);
        } else renderer.event(ev);
      }
      world.events.length = 0;
      acc -= STEP;
      if (++steps >= MAX_STEPS) {
        acc = Math.min(acc, STEP);
        break;
      }
    }
    if (steps) simMs = (performance.now() - t0) / steps;
    const me = world.get(playerId);
    if (me) touch.update(me.data.cls);
    document.documentElement.classList.toggle('inmenu', menu.open || panel.open);
    renderer.draw(hitstop > 0 ? 1 : acc / STEP, gameDt, simMs, dt);
    // A few frames in (the first ones compile shaders), the loading screen fades away,
    // and the loot models start loading in the background.
    // It also waits for the first shaders to finish compiling (up to ten seconds), so the world is all there.
    if (!started && ++frames >= 3 && (renderer.scene3d.warming === 0 || frames > 600)) {
      started = true;
      loading.done();
      for (const n of LOOT_MODELS) request(n);
    }
  });

  // Handy in the browser console while developing.
  // For testing from the browser console: the world, the player and the renderer, and spawn({ kind, x, y, ... }).
  (window as any).droplet = { world, playerId, renderer, spawn: (spec: Parameters<typeof spawn>[1]) => spawn(world, spec) };
}

boot();
