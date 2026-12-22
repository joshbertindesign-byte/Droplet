/** Shared names for Petal's worn models and their inventory portraits. */
export const ADVENTURE_ART = {
  back: ['back0', 'back1', 'back2', 'batWings'],
  ear: ['ear0', 'ear1', 'ear2'],
} as const;

export function adventureArt(item: { slot: string; tier?: number; name?: string; look?: string }) {
  const { slot, tier } = item;
  // Older quest rewards predate the explicit look.
  if (slot === 'back' && (item.look === 'batWings' || item.name === 'Bat Wings')) return 'batWings';
  if (slot !== 'back' && slot !== 'ear') return undefined;
  return tier !== undefined && tier < 3 ? ADVENTURE_ART[slot][tier] : undefined;
}

/** Local swing around the top of a pendant. Mirroring the player also mirrors its pivot. */
export class PendantSwing {
  private speed = 0;
  private angle = 0;
  private previousVx?: number;

  update(dt: number, vx: number, facing: number, tilt: number) {
    if (dt <= 0) return this.angle;
    // An impulse opposite the change in world velocity, including reversals.
    const dv = (vx - (this.previousVx ?? vx)) * facing;
    this.previousVx = vx;
    this.speed -= Math.max(-6, Math.min(6, dv * .018));
    const rest = Math.max(-.3, Math.min(.3, -tilt - vx * facing * .00045));
    // Substep the damped spring and bound the swing away from eyes and hands.
    for (let left = Math.min(dt, .1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.speed += ((rest - this.angle) * 180 - 8 * this.speed) * h;
      this.angle = Math.max(-.55, Math.min(.55, this.angle + this.speed * h));
    }
    return this.angle;
  }
}
