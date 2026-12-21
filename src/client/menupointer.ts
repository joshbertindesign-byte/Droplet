/**
 * Mouse, touch and pen for the menus (the inventory, workbench, bank and skill
 * garden): sends pointer presses, mouse movement and the wheel to whichever
 * menu is open, in the game canvas's own units. The menus decide what a press
 * means (render/hits.ts). Presses on the page's own controls (the on-screen
 * buttons, the Camera panel) are left to them.
 *
 * Also the Bag and Skills buttons for mouse players (touch players have theirs
 * in the touch controls; keys: I and K).
 */
export interface PointerMenu {
  open: boolean;
  pointer(x: number, y: number, kind: 'move' | 'down', touch: boolean): void;
  wheel?(dy: number): void;
}

const CSS = `
.menupill { position: fixed; z-index: 21; bottom: calc(12px + env(safe-area-inset-bottom)); height: 32px; padding: 0 14px;
  border-radius: 16px; display: grid; place-items: center; cursor: pointer; user-select: none;
  font: 800 12px system-ui, sans-serif; color: #fff3cf; letter-spacing: .02em;
  background: rgba(16,45,68,.78); border: 2px solid #ffc456; box-shadow: 0 3px 0 rgba(9,29,52,.75); }
.menupill:hover { background: rgba(23,93,105,.95); border-color: #72edda; }
.menupill.bag { left: calc(100px + env(safe-area-inset-left)); }
.menupill.skills { left: calc(166px + env(safe-area-inset-left)); }
/* Touch players have Gear and Skills in the touch controls. */
.touching .menupill { display: none; }
/* While a menu is open on a touch screen, the Camera button steps aside (it sits where the menu's close button is). */
.inmenu.touching .campill { display: none; }
`;
const OWN = '.btn, .campill, .campanel, .menupill';

export function menuPointer(canvas: HTMLCanvasElement, active: () => PointerMenu | undefined, after: () => void, open: { bag: () => void; skills: () => void }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  for (const [cls, label, fn] of [
    ['bag', 'Bag · I', open.bag],
    ['skills', 'Skills · K', open.skills],
  ] as const) {
    const pill = document.createElement('div');
    pill.className = 'menupill ' + cls;
    pill.textContent = label;
    pill.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!active()) fn();
    });
    document.body.appendChild(pill);
  }

  const at = (ev: { clientX: number; clientY: number }) => {
    const r = canvas.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top] as const;
  };
  const own = (ev: Event) => ev.target instanceof Element && !!ev.target.closest(OWN);
  window.addEventListener(
    'pointerdown',
    (ev) => {
      const m = active();
      if (!m || own(ev) || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      // The menu takes it: the touch stick under the finger must not.
      ev.preventDefault();
      ev.stopPropagation();
      const [x, y] = at(ev);
      m.pointer(x, y, 'down', ev.pointerType !== 'mouse');
      after();
    },
    { capture: true },
  );
  window.addEventListener('pointermove', (ev) => {
    const m = active();
    if (!m || ev.pointerType !== 'mouse' || own(ev)) return;
    const [x, y] = at(ev);
    m.pointer(x, y, 'move', false);
  });
  window.addEventListener(
    'wheel',
    (ev) => {
      const m = active();
      if (!m || !ev.deltaY) return;
      m.wheel?.(ev.deltaY);
    },
    { passive: true },
  );
}
