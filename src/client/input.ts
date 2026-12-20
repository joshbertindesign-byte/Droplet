import { emptyInput, type Input } from '../sim/input';

type Btn = keyof Input['pressed'];

/** Keyboard keys → game buttons. */
const KEYS: Record<string, Btn | 'left' | 'right' | 'up' | 'down' | 'debug' | 'skills' | 'gear'> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up', // jumps, and also means "up" for ↑ + A
  ArrowDown: 'down',
  ' ': 'jump',
  a: 'action',
  s: 'sig',
  d: 'dash',
  Shift: 'dash',
  f: 'use',
  c: 'swap',
  k: 'skills',
  i: 'gear',
  '`': 'debug',
};

/**
 * Standard gamepad layout (Xbox naming; works for Android TV pads too):
 * A jump · X action · Y signature · B dash · RB use · View/Select debug.
 */
const PAD: [number, Btn | 'debug' | 'skills' | 'gear'][] = [
  [0, 'jump'],
  [2, 'action'],
  [3, 'sig'],
  [1, 'dash'],
  [5, 'use'],
  [4, 'swap'],
  [8, 'debug'],
  [9, 'skills'],
  [7, 'gear'],
];

/** Keys while a menu is open. */
const MENU_KEYS: Record<string, string> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'learn',
  Enter: 'learn',
  s: 'forget',
  Backspace: 'forget',
  k: 'close',
  i: 'close',
  Escape: 'close',
};
const MENU_PAD: [number, string][] = [
  [14, 'left'],
  [15, 'right'],
  [12, 'up'],
  [13, 'down'],
  [2, 'learn'],
  [0, 'learn'],
  [3, 'forget'],
  [1, 'close'],
  [9, 'close'],
  [7, 'close'],
];

/** A button from the on-screen touch controls, while a menu is open, becomes this menu key (as on the gamepad). */
const MENU_TOUCH: Record<string, string> = { action: 'learn', jump: 'learn', sig: 'forget', dash: 'close', use: 'close', skills: 'close', gear: 'close' };

/** What the on-screen touch controls are holding (see client/touch.ts). */
export interface TouchState {
  ax: number;
  up: boolean;
  down: boolean;
  jump: boolean;
  action: boolean;
}
const NO_TOUCH: TouchState = { ax: 0, up: false, down: false, jump: false, action: false };

/** Collects keyboard, gamepad and touch state and hands the sim one Input per tick. */
export class InputSource {
  private held = new Set<string>();
  private latched = emptyInput().pressed;
  private padPrev: boolean[] = [];
  private pad = { ax: 0, up: false, down: false, jump: false, action: false };
  onDebug: () => void = () => {};
  onSkills: () => void = () => {};
  onGear: () => void = () => {};
  /** While set, keys and buttons go to this menu instead of the game. */
  menu: ((k: string) => void) | null = null;
  private cmds: string[] = [];
  private stickPrev = { x: 0, y: 0 };
  /** Held by the touch controls; they write it directly. */
  touch: TouchState = { ...NO_TOUCH };

  /**
   * A button tapped on the touch controls: the same as pressing that key. While a
   * menu is open it goes to the menu instead.
   */
  tap(name: Btn | 'skills' | 'gear' | 'debug') {
    if (this.menu) {
      const m = MENU_TOUCH[name];
      if (m) this.menu(m);
      return;
    }
    if (name === 'debug') this.onDebug();
    else if (name === 'skills') {
      this.openMenu();
      this.onSkills();
    } else if (name === 'gear') {
      this.openMenu();
      this.onGear();
    } else this.latched[name] = true;
  }
  /** A direction pushed on the touch stick while a menu is open (one step per push). */
  menuStep(dir: 'left' | 'right' | 'up' | 'down') {
    this.menu?.(dir);
  }

  /** Queue a one-off command (from a menu) for the next tick. */
  queue(cmd: string) {
    this.cmds.push(cmd);
  }
  private openMenu() {
    this.held.clear();
  }
  /** Send keys to a menu until it clears itself (sets menu back to null). */
  startMenu(fn: (k: string) => void) {
    this.held.clear();
    this.menu = fn;
  }

  constructor(target: Window) {
    target.addEventListener('keydown', (ev) => {
      const key = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
      if (this.menu) {
        const m = MENU_KEYS[key];
        if (m || KEYS[key]) ev.preventDefault();
        if (m && !ev.repeat) this.menu(m);
        return;
      }
      const name = KEYS[key];
      if (!name) return;
      ev.preventDefault();
      if (ev.repeat) return;
      this.held.add(name);
      if (name === 'debug') this.onDebug();
      else if (name === 'skills') {
        this.openMenu();
        this.onSkills();
      } else if (name === 'gear') {
        this.openMenu();
        this.onGear();
      } else if (name === 'up') this.latched.jump = true;
      else if (name in this.latched) this.latched[name as Btn] = true;
    });
    target.addEventListener('keyup', (ev) => {
      const name = KEYS[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key];
      if (name) this.held.delete(name);
    });
    target.addEventListener('blur', () => this.held.clear());
  }

  /** Call once per frame. */
  pollGamepad() {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = Array.from(pads).find((g) => g && g.connected);
    if (!gp) {
      this.pad = { ax: 0, up: false, down: false, jump: false, action: false };
      return;
    }
    const b = (i: number) => !!gp.buttons[i]?.pressed;
    if (this.menu) {
      for (const [i, name] of MENU_PAD) {
        if (b(i) && !this.padPrev[i]) this.menu?.(name);
      }
      // The stick moves the menu too, one step per push.
      const sx = Math.abs(gp.axes[0] ?? 0) > 0.6 ? Math.sign(gp.axes[0]) : 0;
      const sy = Math.abs(gp.axes[1] ?? 0) > 0.6 ? Math.sign(gp.axes[1]) : 0;
      if (sx && sx !== this.stickPrev.x) this.menu?.(sx < 0 ? 'left' : 'right');
      if (sy && sy !== this.stickPrev.y) this.menu?.(sy < 0 ? 'up' : 'down');
      this.stickPrev = { x: sx, y: sy };
      gp.buttons.forEach((_, i) => (this.padPrev[i] = b(i)));
      this.pad = { ax: 0, up: false, down: false, jump: false, action: false };
      return;
    }
    let ax = gp.axes[0] ?? 0;
    if (Math.abs(ax) < 0.25) ax = 0;
    if (b(14)) ax = -1;
    if (b(15)) ax = 1;
    const ay = gp.axes[1] ?? 0;
    this.pad = { ax, up: b(12) || ay < -0.5, down: b(13) || ay > 0.5, jump: b(0), action: b(2) };
    for (const [i, name] of PAD) {
      const now = b(i);
      if (now && !this.padPrev[i]) {
        if (name === 'debug') this.onDebug();
        else if (name === 'skills') {
          this.openMenu();
          this.onSkills();
        } else if (name === 'gear') {
          this.openMenu();
          this.onGear();
        } else this.latched[name] = true;
      }
      this.padPrev[i] = now;
    }
  }

  /** The input for one tick. Taps since the last tick are reported once, then cleared. */
  take(): Input {
    const h = this.held;
    const t = this.menu ? NO_TOUCH : this.touch;
    const kx = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
    const inp: Input = {
      ax: kx || this.pad.ax || t.ax,
      up: h.has('up') || this.pad.up || t.up,
      down: h.has('down') || this.pad.down || t.down,
      jump: h.has('up') || h.has('jump') || this.pad.jump || t.jump,
      action: h.has('action') || this.pad.action || t.action,
      pressed: this.latched,
      cmds: this.cmds,
    };
    this.latched = emptyInput().pressed;
    this.cmds = [];
    return inp;
  }
}
