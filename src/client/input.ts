import { emptyInput, type Input } from '../sim/input';

type Btn = keyof Input['pressed'];

/** Keyboard keys → game buttons. */
const KEYS: Record<string, Btn | 'left' | 'right' | 'up' | 'down' | 'debug'> = {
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
  '`': 'debug',
};

/**
 * Standard gamepad layout (Xbox naming; works for Android TV pads too):
 * A jump · X action · Y signature · B dash · RB use · View/Select debug.
 */
const PAD: [number, Btn | 'debug'][] = [
  [0, 'jump'],
  [2, 'action'],
  [3, 'sig'],
  [1, 'dash'],
  [5, 'use'],
  [4, 'swap'],
  [8, 'debug'],
];

/** Collects keyboard and gamepad state and hands the sim one Input per tick. */
export class InputSource {
  private held = new Set<string>();
  private latched = emptyInput().pressed;
  private padPrev: boolean[] = [];
  private pad = { ax: 0, up: false, down: false, jump: false, action: false };
  onDebug: () => void = () => {};

  constructor(target: Window) {
    target.addEventListener('keydown', (ev) => {
      const name = KEYS[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key];
      if (!name) return;
      ev.preventDefault();
      if (ev.repeat) return;
      this.held.add(name);
      if (name === 'debug') this.onDebug();
      else if (name === 'up') this.latched.jump = true;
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
        else this.latched[name] = true;
      }
      this.padPrev[i] = now;
    }
  }

  /** The input for one tick. Taps since the last tick are reported once, then cleared. */
  take(): Input {
    const h = this.held;
    const kx = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
    const inp: Input = {
      ax: kx || this.pad.ax,
      up: h.has('up') || this.pad.up,
      down: h.has('down') || this.pad.down,
      jump: h.has('up') || h.has('jump') || this.pad.jump,
      action: h.has('action') || this.pad.action,
      pressed: this.latched,
    };
    this.latched = emptyInput().pressed;
    return inp;
  }
}
