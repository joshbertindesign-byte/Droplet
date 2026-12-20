// The tile map: solid ground of a few types, plus one-way ledges you can jump up
// through. Built from a text grid so levels can be edited by hand, with optional
// extra ledges given in pixels (planks, floating islands, roofs).

export const TS = 40; // tile size in world pixels

/**
 * Tile types by the character that draws them in a level grid. Add a new type here
 * (and a look for it in render/scene.ts) and it can be used in any level.
 */
export interface TileType {
  id: number;
  name: string;
  solid: boolean;
}
export const TILE_TYPES: Record<string, TileType> = {
  '#': { id: 1, name: 'dirt', solid: true },
  '^': { id: 2, name: 'spike', solid: true },
  '%': { id: 3, name: 'stone', solid: true },
};
export const TILE_BY_ID: TileType[] = [];
for (const t of Object.values(TILE_TYPES)) TILE_BY_ID[t.id] = t;
export const SPIKE = TILE_TYPES['^'].id;

/** A walkable top edge: a run of ground tops, a one-way ledge, or the top of an object. */
export interface Surface {
  id: number;
  x: number; // left edge
  y: number; // top, in world pixels
  w: number;
  floor: boolean; // true for solid ground (can't drop through)
  ent?: number; // set when the surface is the top of an entity
  /** How a ledge looks: 'plank' (default), 'island', or 'roof' (drawn by the building). */
  style?: string;
}

export interface Marker {
  ch: string;
  x: number; // centre of the cell
  y: number; // bottom of the cell (feet position)
}

export interface LedgeSpec {
  x: number;
  y: number;
  w: number;
  style?: string;
}

/** Characters that are neither tiles nor ledges become markers (things to place). */
const isMarker = (ch: string) => ch !== '.' && ch !== '=' && !(ch in TILE_TYPES);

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

  constructor(grid: string, extraLedges: LedgeSpec[] = []) {
    // Only the line break right after the opening backtick is skipped: blank rows at the top are sky.
    const lines = grid.replace(/^\n/, '').replace(/\s+$/, '').split('\n').map((l) => l.trimEnd());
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
        const type = TILE_TYPES[ch];
        if (type && c < this.cols) this.data[r * this.cols + c] = type.id;
        else if (isMarker(ch) && c < this.cols) this.markers.push({ ch, x: c * TS + TS / 2, y: (r + 1) * TS });
        if (ch === '=' && ledgeStart < 0) ledgeStart = c;
        if (ch !== '=' && ledgeStart >= 0) {
          this.ledges.push({ id: 0, x: ledgeStart * TS, y: r * TS, w: (c - ledgeStart) * TS, floor: false });
          ledgeStart = -1;
        }
      }
    }
    for (const l of extraLedges) this.ledges.push({ id: 0, x: l.x, y: l.y, w: l.w, floor: false, style: l.style });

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

  /** The tile type id at a cell (0 = empty). Outside the map counts as plain ground, open above. */
  tile(c: number, r: number): number {
    if (r < 0) return 0;
    if (c < 0 || c >= this.cols || r >= this.rows) return 1;
    return this.data[r * this.cols + c];
  }

  /** Out-of-bounds counts as solid at the sides and bottom, open at the top. */
  solid(c: number, r: number): boolean {
    const t = this.tile(c, r);
    return t > 0 && (TILE_BY_ID[t]?.solid ?? true);
  }

  groundSurface(c: number, r: number): Surface | null {
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return null;
    const i = this.topAt[r * this.cols + c];
    return i >= 0 ? this.surfaces[i] : null;
  }
}
