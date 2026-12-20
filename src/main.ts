import { loadSky } from './render3d/sky3d';
import { loadModels } from './render3d/models';
import { loadUiArt } from './render/uiart';
import { Application } from 'pixi.js';
import { InputSource } from './client/input';
import { lockPage, TouchControls } from './client/touch';
import { createGame } from './game';
import { loadArt } from './render/art';
import { Renderer } from './render/renderer';
import { World } from './sim/world';
import { MENUS } from './render/menus';

async function boot() {
  const app = new Application();
  await app.init({
    resizeTo: window,
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
  });
  document.body.appendChild(app.canvas);

  const [art] = await Promise.all([loadArt(), loadSky(), loadModels(), loadUiArt()]);
  const { world, playerId } = createGame(Date.now() >>> 0);
  const renderer = new Renderer(app, world, art, playerId);
  // The 3D world goes underneath; Pixi's transparent canvas (HUD, menus, effects) stays on top.
  document.body.insertBefore(renderer.scene3d.canvas, app.canvas);
  const input = new InputSource(window);
  lockPage();
  const touch = new TouchControls(input);
  document.body.appendChild(touch.root);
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

  // Fixed 60 Hz simulation, drawn at whatever rate the screen runs.
  const STEP = World.DT;
  let acc = 0;
  let hitstop = 0;
  let simMs = 0;
  app.ticker.add((tk) => {
    const dt = Math.min(tk.deltaMS / 1000, 0.25);
    input.pollGamepad();
    if (hitstop > 0) hitstop -= dt;
    else acc += dt;
    const t0 = performance.now();
    let steps = 0;
    while (acc >= STEP && hitstop <= 0) {
      world.step(new Map([[playerId, input.take()]]));
      for (const ev of world.events) {
        if (ev.t === 'hitstop') hitstop = Math.max(hitstop, ev.s);
        else if (ev.t === 'menu') {
          if (ev.player === playerId) openMenu(ev.menu);
        } else renderer.event(ev);
      }
      world.events.length = 0;
      acc -= STEP;
      steps++;
    }
    if (steps) simMs = (performance.now() - t0) / steps;
    const me = world.get(playerId);
    if (me) touch.update(me.data.cls);
    renderer.draw(hitstop > 0 ? 1 : acc / STEP, dt, simMs);
  });

  // Handy in the browser console while developing.
  (window as any).droplet = { world, playerId, renderer };
}

boot();
