// The tile map: solid ground, plus one-way ledges you can jump up through.
// Built from a text grid so levels can be edited by hand (see game/level.ts).

export const TS = 40; // tile size in world pixels

export const Tile = { Empty: 0, Ground: 1 } as const;

/** A walkable top edge: a run of ground tops, a one-way ledge, or the top of an object. */
export interface Surface {
  id: number;
  x: number; // left edge
  y: number; // top, in world pixels
  w: number;
  floor: boolean; // true for solid ground (can't drop through)
  ent?: number; // set when the surface is the top of an entity
}

export interface Marker {
  ch: string;
  x: number; // centre of the cell
  y: number; // bottom of the cell (feet position)
}

export class TileMap {
  readonly cols: number;
  readonly rows: number;
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
  /** Ground-top runs and ledges, fixed for the life of the map. */
  readonly surfaces: Surface[] = [];
  readonly ledges: Surface[] = [];
  readonly markers: Marker[] = [];
  /** For each cell whose top is walkable ground, the surface it belongs to. */
  private topAt: Int32Array;

  constructor(grid: string) {
    const lines = grid.replace(/^\n+|\s+$/g, '').split('\n').map((l) => l.trimEnd());
    this.rows = lines.length;
    this.cols = Math.max(...lines.map((l) => l.length));
    this.width = this.cols * TS;
    this.height = this.rows * TS;
    this.data = new Uint8Array(this.cols * this.rows);
    this.topAt = new Int32Array(this.cols * this.rows).fill(-1);

    for (let r = 0; r < this.rows; r++) {
      let ledgeStart = -1;
      for (let c = 0; c <= this.cols; c++) {
        const ch = lines[r][c] ?? '.';
        if (ch === '#') this.data[r * this.cols + c] = Tile.Ground;
        else if (ch !== '.' && ch !== '=' && c < this.cols)
          this.markers.push({ ch, x: c * TS + TS / 2, y: (r + 1) * TS });
        if (ch === '=' && ledgeStart < 0) ledgeStart = c;
        if (ch !== '=' && ledgeStart >= 0) {
          const s: Surface = { id: 0, x: ledgeStart * TS, y: r * TS, w: (c - ledgeStart) * TS, floor: false };
          this.ledges.push(s);
          ledgeStart = -1;
        }
      }
    }
    // Ground-top runs: solid cells with open air above, merged left to right.
    for (let r = 0; r < this.rows; r++) {
      let start = -1;
      for (let c = 0; c <= this.cols; c++) {
        const top = c < this.cols && this.solid(c, r) && !this.solid(c, r - 1);
        if (top && start < 0) start = c;
        if (!top && start >= 0) {
          const s: Surface = { id: 0, x: start * TS, y: r * TS, w: (c - start) * TS, floor: true };
          this.surfaces.push(s);
          for (let k = start; k < c; k++) this.topAt[r * this.cols + k] = this.surfaces.length - 1;
          start = -1;
        }
      }
    }
    this.surfaces.push(...this.ledges);
    this.surfaces.forEach((s, i) => (s.id = i + 1));
  }

  /** Out-of-bounds counts as solid at the sides and bottom, open at the top. */
  solid(c: number, r: number): boolean {
    if (c < 0 || c >= this.cols) return true;
    if (r < 0) return false;
    if (r >= this.rows) return true;
    return this.data[r * this.cols + c] === Tile.Ground;
  }

  groundSurface(c: number, r: number): Surface | null {
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return null;
    const i = this.topAt[r * this.cols + c];
    return i >= 0 ? this.surfaces[i] : null;
  }
}
