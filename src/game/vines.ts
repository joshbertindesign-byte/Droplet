import type { Entity } from '../sim/entity';
import type { Input } from '../sim/input';
import type { Surface } from '../sim/tiles';
import type { World } from '../sim/world';

const reach = 23;
const climbSpeed = 102;

/** Use the same ledge and length as the painted vine. A climber holds on at chest height. */
function withinReach(p: Entity, l: Surface) {
  return l.vine && Math.abs(p.x - l.x - l.w / 2) <= reach &&
    p.y > l.y && p.y - p.h * .75 <= l.y + l.vine;
}

export function climbing(w: World, p: Entity, input: Input): Surface | undefined {
  const d = p.data;
  const previous = d.vine;
  d.vine = 0;
  if (!previous && !input.up) return;
  if (d.lock > 0 || d.dash > 0 || d.chest || d.grab || d.carry || d.dive || d.charging ||
      input.action || d.buf.action || d.buf.sig || d.buf.use || d.buf.dash || input.down) return;
  if (previous && !input.up && (Math.abs(input.ax) > .35 || input.pressed.jump)) {
    if (input.pressed.jump) d.coyote = .09;
    return;
  }
  const ledge = w.map.ledgesAt(p.x).find(l => (!previous || previous === l.id) && withinReach(p,l));
  if (!ledge) return;
  d.vine = ledge.id;
  d.buf.jump = d.coyote = 0; // ArrowUp doubles as jump away from a vine.
  p.dropT = 0;
  p.dropFrom = null;
  return ledge;
}

export function moveOnVine(w: World, p: Entity, ledge: Surface, up: boolean, dt: number) {
  const dx = ledge.x + ledge.w / 2 - p.x;
  p.vx = Math.max(-160, Math.min(160, dx / dt));
  p.vy = up ? -Math.min(climbSpeed, (p.y - ledge.y) / dt) : 0;
  w.move(p, 0);
  if (p.y <= ledge.y + .001) {
    p.y = ledge.y;
    p.vx = p.vy = 0;
    p.ground = ledge;
    p.onGround = true;
    p.data.vine = 0;
  } else if (p.wallHit || (up && !p.vy)) {
    p.data.vine = 0;
  }
}
