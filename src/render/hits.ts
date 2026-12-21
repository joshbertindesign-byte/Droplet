/**
 * Pointer control for menus (mouse, touch, pen), beside the keys and gamepad.
 *
 * A menu redraws every frame, and as it draws it lists what can be pressed
 * (`add`): a rectangle in the menu's own units, what hovering it does and what
 * pressing it does. The menu's `pointer` then asks which one is under the
 * pointer. Rules, the same in every menu:
 * - a mouse highlights what it's over, and a click does it;
 * - a finger's first tap picks a thing (so you can read about it), and a
 *   second tap, or the action button, does it;
 * - pressing outside the menu's frame closes it; the frame itself does nothing.
 * Keys and the gamepad work as before; the selection is shared.
 */
export interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Mouse over it (selects, for things that can be selected). */
  hover?: () => void;
  /** Pressed. `touch`: by a finger or pen (no hover came first). */
  press: (touch: boolean) => void;
}

export class Hits {
  private list: Hit[] = [];
  /** The menu's frame: a press inside it that hits nothing is ignored; outside closes. */
  frame = { x: 0, y: 0, w: 0, h: 0 };

  begin() {
    this.list.length = 0;
  }
  /** Something pressable, centred on (cx, cy). Later ones are on top. */
  add(cx: number, cy: number, w: number, h: number, press: (touch: boolean) => void, hover?: () => void) {
    this.list.push({ x: cx - w / 2, y: cy - h / 2, w, h, press, hover });
  }
  at(x: number, y: number): Hit | undefined {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
    }
    return undefined;
  }
  inFrame(x: number, y: number) {
    const f = this.frame;
    return x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h;
  }
  /**
   * A pointer event at (x, y) in the menu's units. Returns 'close' when the
   * press was outside the frame.
   */
  pointer(x: number, y: number, kind: 'move' | 'down', touch: boolean): 'close' | undefined {
    const h = this.at(x, y);
    if (kind === 'move') {
      h?.hover?.();
      return;
    }
    if (h) h.press(touch);
    else if (!this.inFrame(x, y)) return 'close';
    return;
  }
}
