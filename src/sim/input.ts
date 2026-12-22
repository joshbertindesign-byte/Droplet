// One player's input for one tick. Held keys plus "pressed since last tick" edges,
// so a quick tap between two ticks is never lost. This is also what an online
// client will send to the server each tick.

export interface Input {
  /** -1 (left) .. 1 (right). */
  ax: number;
  up: boolean;
  down: boolean;
  jump: boolean; // held
  action: boolean; // held (the pirate charges while it's down)
  pressed: { jump: boolean; action: boolean; sig: boolean; dash: boolean; use: boolean; swap: boolean };
  /** Visible world bounds before camera shake, used by Ring Out. */
  view?: { left: number; right: number; top: number; bottom: number };
  /** One-off commands from menus, e.g. "learn:roll". */
  cmds?: string[];
}

export const emptyInput = (): Input => ({
  ax: 0,
  up: false,
  down: false,
  jump: false,
  action: false,
  pressed: { jump: false, action: false, sig: false, dash: false, use: false, swap: false },
});
