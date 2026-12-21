import type { InputSource, TouchState } from './input';

/**
 * On-screen controls for phones and tablets. They feed the same InputSource as
 * the keyboard and gamepad, so the game can't tell them apart.
 *
 * Left thumb: a stick that appears where you touch (left/right to move, up/down
 * for aiming, ↑/↓ moves and opening chests). Right thumb: Jump and the class's
 * action, with Dash, Signature and Use (F) around them. Top: swap class, gear and
 * skills. While a menu is open the stick steps through it, the action button
 * chooses, Signature takes back and Dash closes.
 *
 * They show on touch screens (or after the first touch) and stay out of the way
 * of the HUD, which keeps the top-left and top-right corners.
 */
type Button = keyof TouchState | 'sig' | 'dash' | 'use' | 'swap' | 'skills' | 'gear';

/** What the action and signature buttons say, per class (anything unlisted shows the generic names). */
const LABELS: Record<string, { action: string; sig: string }> = {
  lucha: { action: 'Grab', sig: 'Sig' },
  pirate: { action: 'Fire', sig: 'Sig' },
  bee: { action: 'Bee', sig: 'Sig' },
};

const STICK_R = 56; // how far the knob travels, in CSS pixels
const DEAD = 0.22; // no movement inside this fraction of the travel
const VERT = 0.55; // up/down need this much push

const CSS = `
.touch { position: fixed; inset: 0; pointer-events: none; z-index: 10; display: none;
  font: 800 13px system-ui, sans-serif; color: #fff3cf; letter-spacing: .02em; }
.touch.on { display: block; }
.touch .zone { position: absolute; left: 0; top: 64px; bottom: 0; width: 45%; pointer-events: auto; }
.touch .base, .touch .knob { position: absolute; border-radius: 50%; transform: translate(-50%, -50%); display: none; }
.touch .base { width: ${STICK_R * 2 + 28}px; height: ${STICK_R * 2 + 28}px; background: rgba(16,45,68,.42); border: 2px solid rgba(114,237,218,.55); }
.touch .knob { width: 58px; height: 58px; background: rgba(23,93,105,.9); border: 2px solid #ffc456; }
.touch .zone.active .base, .touch .zone.active .knob { display: block; }
.touch .hint { position: absolute; left: calc(26px + env(safe-area-inset-left)); bottom: calc(26px + env(safe-area-inset-bottom));
  width: 92px; height: 92px; border-radius: 50%; border: 2px dashed rgba(114,237,218,.45); display: grid; place-items: center;
  color: rgba(255,243,207,.7); font-size: 11px; text-align: center; }
.touch .zone.active .hint, .touch .zone.used .hint { display: none; }
/* In a menu the buttons step back so the panel shows through; the ones a menu doesn't use hide. */
.touch.menu .btn { opacity: .6; }
.touch.menu .btn.nomenu { display: none; }
.touch .btn { position: absolute; pointer-events: auto; border-radius: 50%; display: grid; place-items: center;
  background: rgba(16,45,68,.78); border: 2px solid #ffc456; box-shadow: 0 3px 0 rgba(9,29,52,.75); }
.touch .btn.down { background: rgba(23,93,105,.95); border-color: #72edda; transform: translateY(2px); box-shadow: none; }
.touch .big { width: 76px; height: 76px; font-size: 15px; }
.touch .mid { width: 56px; height: 56px; font-size: 12px; }
.touch .small { width: 52px; height: 32px; border-radius: 16px; font-size: 11px; }
`;

export class TouchControls {
  readonly root = document.createElement('div');
  private zone = document.createElement('div');
  private base = document.createElement('div');
  private knob = document.createElement('div');
  private buttons: Partial<Record<Button, HTMLDivElement>> = {};
  private stickId: number | null = null;
  private origin = { x: 0, y: 0 };
  private menuDir = '';
  private mode = '';

  constructor(private input: InputSource) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    this.root.className = 'touch';
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'touch here to move';
    this.zone.className = 'zone';
    this.base.className = 'base';
    this.knob.className = 'knob';
    this.zone.append(hint, this.base, this.knob);
    this.root.appendChild(this.zone);
    this.stick();

    // Right thumb, measured from the bottom-right corner (inside the safe area).
    const R = 'env(safe-area-inset-right)';
    const B = 'env(safe-area-inset-bottom)';
    this.button('jump', 'Jump', 'big', `right: calc(22px + ${R}); bottom: calc(26px + ${B})`);
    this.button('action', 'Act', 'big', `right: calc(112px + ${R}); bottom: calc(50px + ${B})`);
    this.button('dash', 'Dash', 'mid', `right: calc(34px + ${R}); bottom: calc(118px + ${B})`);
    this.button('sig', 'Sig', 'mid', `right: calc(116px + ${R}); bottom: calc(140px + ${B})`);
    this.button('use', 'Use', 'mid', `right: calc(198px + ${R}); bottom: calc(30px + ${B})`);
    this.buttons.use!.classList.add('nomenu');
    this.buttons.jump!.classList.add('nomenu');
    // Top, under the quest tracker.
    this.button('skills', 'Skills', 'small', `right: calc(14px + ${R}); top: 50px`);
    this.button('gear', 'Gear', 'small', `right: calc(72px + ${R}); top: 50px`);
    this.button('swap', 'Class', 'small', `right: calc(130px + ${R}); top: 50px`);
    this.buttons.swap!.classList.add('nomenu');

    // Show on touch screens, or as soon as anyone touches.
    if (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0) this.show();
    window.addEventListener('touchstart', () => this.show(), { passive: true, once: true });
  }

  show() {
    this.root.classList.add('on');
    // Lets other on-screen controls (the Camera button) move out of the thumbs' way.
    document.documentElement.classList.add('touching');
  }

  /**
   * Name the buttons for the player's class, or for the open menu (call each
   * frame; it only touches the page when something changed).
   */
  update(cls: string) {
    const inMenu = !!this.input.menu;
    const mode = inMenu ? 'menu' : cls;
    if (mode === this.mode) return;
    this.mode = mode;
    this.root.classList.toggle('menu', inMenu);
    const l = inMenu ? { action: 'Choose', sig: 'Undo' } : (LABELS[cls] ?? { action: 'Act', sig: 'Sig' });
    this.buttons.action!.textContent = l.action;
    this.buttons.sig!.textContent = l.sig;
    this.buttons.dash!.textContent = inMenu ? 'Close' : 'Dash';
  }

  private button(name: Button, label: string, size: string, pos: string) {
    const b = document.createElement('div');
    b.className = `btn ${size}`;
    b.textContent = label;
    b.style.cssText = pos;
    this.root.appendChild(b);
    this.buttons[name] = b;
    const t = this.input.touch;
    const release = (ev: PointerEvent) => {
      if (!b.classList.contains('down')) return;
      b.classList.remove('down');
      if (name === 'jump' || name === 'action') t[name] = false;
      b.releasePointerCapture?.(ev.pointerId);
    };
    b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      b.setPointerCapture?.(ev.pointerId);
      b.classList.add('down');
      // Jump and the action are held (a pirate charges while Act is down); everything also counts as a press.
      if ((name === 'jump' || name === 'action') && !this.input.menu) t[name] = true;
      this.input.tap(name as Parameters<InputSource['tap']>[0]);
    });
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
  }

  private stick() {
    const t = this.input.touch;
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== this.stickId) return;
      this.stickId = null;
      this.zone.classList.remove('active');
      Object.assign(t, { ax: 0, up: false, down: false });
      this.menuDir = '';
    };
    this.zone.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (this.stickId !== null) return;
      this.stickId = ev.pointerId;
      this.zone.setPointerCapture?.(ev.pointerId);
      this.origin = { x: ev.clientX, y: ev.clientY };
      this.zone.classList.add('active', 'used');
      this.place(0, 0);
    });
    this.zone.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== this.stickId) return;
      let dx = ev.clientX - this.origin.x;
      let dy = ev.clientY - this.origin.y;
      const L = Math.hypot(dx, dy);
      // Drag past the edge and the stick follows your thumb, so it never runs out.
      if (L > STICK_R) {
        this.origin.x += (dx * (L - STICK_R)) / L;
        this.origin.y += (dy * (L - STICK_R)) / L;
        dx = (dx * STICK_R) / L;
        dy = (dy * STICK_R) / L;
      }
      this.place(dx, dy);
      const x = dx / STICK_R;
      const y = dy / STICK_R;
      if (this.input.menu) {
        // In a menu: one step per push, like the gamepad stick.
        const dir = Math.abs(x) > 0.6 && Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : Math.abs(y) > 0.6 ? (y < 0 ? 'up' : 'down') : '';
        if (dir && dir !== this.menuDir) this.input.menuStep(dir as 'left');
        this.menuDir = dir;
        return;
      }
      t.ax = Math.abs(x) < DEAD ? 0 : Math.max(-1, Math.min(1, (x - Math.sign(x) * DEAD) / (1 - DEAD)));
      t.up = y < -VERT;
      t.down = y > VERT;
    });
    this.zone.addEventListener('pointerup', end);
    this.zone.addEventListener('pointercancel', end);
  }

  private place(dx: number, dy: number) {
    const { x, y } = this.origin;
    this.base.style.left = `${x}px`;
    this.base.style.top = `${y - this.zone.getBoundingClientRect().top}px`;
    this.knob.style.left = `${x + dx}px`;
    this.knob.style.top = `${y + dy - this.zone.getBoundingClientRect().top}px`;
  }
}

/**
 * Stop the browser treating play as page use: no pinch or double-tap zoom, no
 * text selection, no long-press menus or callouts, no pull-to-refresh or scroll.
 */
export function lockPage() {
  const stop = (ev: Event) => ev.preventDefault();
  // Touches never scroll, zoom or select (the controls use pointer events, which still fire).
  document.addEventListener('touchstart', (ev) => ev.touches.length > 1 && ev.preventDefault(), { passive: false });
  document.addEventListener('touchmove', stop, { passive: false });
  // iOS Safari ignores user-scalable=no, so block its pinch gestures directly.
  for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, stop, { passive: false });
  // Double-tap to zoom (older iOS ignores touch-action on its own).
  let last = 0;
  document.addEventListener(
    'touchend',
    (ev) => {
      const now = performance.now();
      if (now - last < 320) ev.preventDefault();
      last = now;
    },
    { passive: false },
  );
  document.addEventListener('dblclick', stop);
  document.addEventListener('contextmenu', stop);
  document.addEventListener('selectstart', stop);
  // Ctrl/⌘ + wheel zoom on trackpads.
  document.addEventListener('wheel', (ev) => ev.ctrlKey && ev.preventDefault(), { passive: false });
}
