import { graphics, setLowGraphics } from '../render/quality';
import { CAMERA, FLAT, SLIDERS, SUGGESTED, TOGGLES, saveCamera, type CameraSettings } from '../render3d/camera';
import { KITS } from '../render3d/kits';

/**
 * The Camera panel: sliders and switches for how the world is drawn (see
 * render3d/camera.ts), changed live while you play. Opened with V on a
 * keyboard, or the Camera button (bottom left, or in the top row on a touch
 * screen). The rows come from SLIDERS and TOGGLES, so a new setting only needs
 * a row there.
 *
 * Sliders are drawn by hand rather than with <input type=range>: the page stops
 * touch drags from scrolling or zooming (lockPage), which also stops a native
 * slider's thumb on iPhones. Everything here reacts to pointer events instead,
 * which still arrive.
 */
const CSS = `
.campill { position: fixed; z-index: 21; left: calc(12px + env(safe-area-inset-left)); bottom: calc(12px + env(safe-area-inset-bottom));
  height: 32px; padding: 0 14px; border-radius: 16px; display: grid; place-items: center; cursor: pointer;
  font: 800 12px system-ui, sans-serif; color: #fff3cf; letter-spacing: .02em;
  background: rgba(16,45,68,.78); border: 2px solid #ffc456; box-shadow: 0 3px 0 rgba(9,29,52,.75); }
.touching .campill { left: auto; bottom: auto; top: 50px; right: calc(188px + env(safe-area-inset-right)); height: 28px; padding: 0 10px; font-size: 11px; }
.campill.on { background: rgba(23,93,105,.95); border-color: #72edda; }
.campanel { position: fixed; z-index: 22; left: calc(10px + env(safe-area-inset-left)); top: 70px; width: 286px; display: none;
  padding: 10px 12px 12px; border-radius: 14px; background: rgba(12,34,54,.9); border: 2px solid #ffc456;
  box-shadow: 0 4px 0 rgba(9,29,52,.6); font: 700 12px system-ui, sans-serif; color: #fff3cf; }
.campanel.open { display: block; }
.campanel .head { display: flex; align-items: center; justify-content: space-between; font-size: 14px; font-weight: 800; margin-bottom: 4px; }
.campanel .low-graphics { margin-left: auto; margin-right: 8px; padding: 4px 9px; font: 700 11px system-ui; color: inherit; }
.campanel .x { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
  background: rgba(255,243,207,.1); font-size: 16px; }
.campanel .row { margin: 4px 0 2px; }
.campanel .row.off { opacity: .4; }
.campanel .top { display: flex; justify-content: space-between; }
.campanel .val { color: #72edda; }
.campanel .line { display: flex; align-items: center; gap: 6px; height: 34px; }
.campanel .step { width: 30px; height: 30px; flex: none; border-radius: 8px; display: grid; place-items: center; cursor: pointer;
  background: rgba(255,243,207,.12); font-size: 16px; font-weight: 800; }
.campanel .track { position: relative; flex: 1; height: 34px; cursor: pointer; }
.campanel .rail { position: absolute; left: 0; right: 0; top: 15px; height: 4px; border-radius: 2px; background: rgba(255,243,207,.25); }
.campanel .fill { position: absolute; left: 0; top: 15px; height: 4px; border-radius: 2px; background: #72edda; }
.campanel .thumb { position: absolute; top: 7px; width: 20px; height: 20px; margin-left: -10px; border-radius: 50%;
  background: #ffc456; box-shadow: 0 2px 0 rgba(9,29,52,.7); }
.campanel .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
.campanel .chip { padding: 7px 10px; border-radius: 15px; cursor: pointer; background: rgba(255,243,207,.1); border: 1.5px solid rgba(255,243,207,.3); }
.campanel .chip.on { background: rgba(23,93,105,.95); border-color: #72edda; }
.campanel .chip.off { opacity: .4; }
.campanel .btns { display: flex; gap: 6px; }
.campanel .btn { flex: 1; text-align: center; padding: 8px 4px; border-radius: 9px; cursor: pointer; background: rgba(255,196,86,.18); border: 1.5px solid #ffc456; }
.campanel .note { margin-top: 7px; font-weight: 600; font-size: 11px; color: rgba(255,243,207,.75); }
/* Short screens (a phone on its side): tighter rows so the whole panel fits under the HUD. */
@media (max-height: 520px) {
  .campanel { top: 44px; width: 300px; padding: 6px 10px 8px; font-size: 11px; }
  .campanel .head { font-size: 12px; margin-bottom: 0; }
  .campanel .x { width: 24px; height: 24px; font-size: 14px; }
  .campanel .row { margin: 1px 0 0; }
  .campanel .line { height: 28px; }
  .campanel .step { width: 26px; height: 26px; }
  .campanel .track { height: 28px; }
  .campanel .rail, .campanel .fill { top: 12px; }
  .campanel .thumb { top: 5px; width: 18px; height: 18px; margin-left: -9px; }
  .campanel .chips { gap: 4px; margin: 5px 0; }
  .campanel .chip { padding: 5px 7px; }
  .campanel .btn { padding: 6px 4px; }
  .campanel .note { margin-top: 4px; font-size: 10px; }
}
@media (max-height: 440px) {
  .campanel { top: max(4px, min(44px, 100vh - 342px)); }
  .campanel .row { display: grid; grid-template-columns: 148px 1fr; align-items: center; }
  .campanel .top { display: block; line-height: 13px; }
  .campanel .val { display: block; }
  .campanel .track { margin: 0 6px; }
}
@media (max-height: 350px) {
  .campanel .note { display: none; }
}
`;

const el = (cls: string, parent?: HTMLElement, text?: string) => {
  const e = document.createElement('div');
  e.className = cls;
  if (text) e.textContent = text;
  parent?.appendChild(e);
  return e;
};

/** Run on pointerdown (a tap), never on click: the page swallows quick second taps. */
const tap = (e: HTMLElement, fn: () => void) =>
  e.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    fn();
  });

export class CameraPanel {
  readonly pill = el('campill', undefined, 'Camera');
  readonly panel = el('campanel');
  private redraws: (() => void)[] = [];
  private note: HTMLElement;

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    tap(this.pill, () => this.toggle());
    this.panel.addEventListener('pointerdown', (ev) => ev.stopPropagation());

    const head = el('head', this.panel, 'Camera');
    const low = document.createElement('button');
    low.type = 'button';
    low.className = 'chip low-graphics';
    head.appendChild(low);
    const toggleLow = () => {
      setLowGraphics(!graphics.low);
      this.redraw();
    };
    tap(low, toggleLow);
    // Keyboard activation produces a click without a pointerdown.
    low.addEventListener('click', ev => { if (ev.detail === 0) toggleLow(); });
    this.redraws.push(() => {
      low.textContent = graphics.low ? 'Low graphics · On' : 'Low graphics · Off';
      low.classList.toggle('on', graphics.low);
      low.setAttribute('aria-pressed', String(graphics.low));
    });
    tap(el('x', head, '×'), () => this.toggle(false));

    for (const s of SLIDERS) {
      const row = el('row', this.panel);
      const top = el('top', row);
      el('', top, s.label);
      const val = el('val', top);
      const line = el('line', row);
      const minus = el('step', line, '−');
      const track = el('track', line);
      el('rail', track);
      const fill = el('fill', track);
      const thumb = el('thumb', track);
      const plus = el('step', line, '+');
      const set = (v: number) => {
        v = Math.round(Math.min(s.max, Math.max(s.min, v)) / s.step) * s.step;
        CAMERA[s.key] = Number(v.toFixed(2));
        this.changed();
      };
      const fromX = (x: number) => {
        const r = track.getBoundingClientRect();
        set(s.min + ((x - r.left) / r.width) * (s.max - s.min));
      };
      track.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        track.setPointerCapture(ev.pointerId);
        fromX(ev.clientX);
      });
      track.addEventListener('pointermove', (ev) => {
        if (track.hasPointerCapture(ev.pointerId)) fromX(ev.clientX);
      });
      tap(minus, () => set(CAMERA[s.key] - s.step));
      tap(plus, () => set(CAMERA[s.key] + s.step));
      this.redraws.push(() => {
        const v = CAMERA[s.key];
        const f = ((v - s.min) / (s.max - s.min)) * 100;
        thumb.style.left = `${f}%`;
        fill.style.width = `${f}%`;
        val.textContent = s.show(v);
        row.classList.toggle('off', !!s.needsPerspective && CAMERA.fov === 0);
      });
    }

    const chips = el('chips', this.panel);
    for (const t of TOGGLES) {
      const chip = el('chip', chips, t.label);
      tap(chip, () => {
        CAMERA[t.key] = !CAMERA[t.key];
        this.changed();
      });
      this.redraws.push(() => {
        chip.classList.toggle('on', CAMERA[t.key]);
        chip.classList.toggle('off', !!t.needsPerspective && CAMERA.fov === 0);
      });
    }

    const btns = el('btns', this.panel);
    const preset = (label: string, p: CameraSettings) => tap(el('btn', btns, label), () => (Object.assign(CAMERA, p), this.changed()));
    preset('Depth (default)', SUGGESTED);
    preset('Flat view', FLAT);
    this.note = el('note', this.panel);

    window.addEventListener('keydown', (ev) => {
      if ((ev.key === 'v' || ev.key === 'V') && !ev.repeat && !ev.ctrlKey && !ev.metaKey) this.toggle();
    });
    this.redraw();
    // The hint can change by itself (the painted ground finishing loading).
    setInterval(() => this.panel.classList.contains('open') && this.redraw(), 700);
  }

  /** Open or close (or flip). */
  toggle(open = !this.panel.classList.contains('open')) {
    this.panel.classList.toggle('open', open);
    this.pill.classList.toggle('on', open);
  }

  private changed() {
    saveCamera();
    this.redraw();
  }

  private redraw() {
    for (const r of this.redraws) r();
    this.note.textContent =
      graphics.low
        ? 'Low keeps the HUD sharp and draws a softer world with fewer background plants.'
        : CAMERA.fov === 0
          ? 'Raise Perspective to try depth. Angle and scenery depth need it.'
          : !KITS.rill
            ? 'Loading the painted ground…'
            : 'Perspective runs a little slower on phones than the flat view.';
  }
}
