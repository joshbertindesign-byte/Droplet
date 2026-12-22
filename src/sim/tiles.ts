// The tile map: solid ground of a few types, plus one-way ledges you can jump up
// through. Built from a text grid so levels can be edited by hand, with optional
// extra ledges given in pixels (planks and floating islands).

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
  '|': { id: 6, name: 'log', solid: true },
  '&': { id: 4, name: 'rock', solid: true }, // cave rock
  '+': { id: 5, name: 'gate', solid: true }, // stays shut until a world flag opens it (see game/rooms.ts)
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
  /** How a ledge looks: 'plank' (default) or 'island'. */
  style?: string;
  /** Length in pixels of a climbable vine at the centre of this ledge. */
  vine?: number;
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
  /** Length in pixels of a climbable vine at the centre of this ledge. */
  vine?: number;
}

/** Parses a level grid into rows. Only the line break right after the opening backtick is skipped: blank rows at the top are sky. */
export const gridLines = (grid: string) => grid.replace(/^\n/, '').replace(/\s+$/, '').split('\n').map((l) => l.trimEnd());

/**
 * Joins several grids into one, each at its own cell offset. Cells no grid covers
 * become `fill` (solid stone by default), so areas are walled off from each other.
 */
export function stitchGrids(parts: { grid: string; col: number; row: number }[], fill = '%'): string {
  const sized = parts.map((p) => {
    const lines = gridLines(p.grid);
    return { ...p, lines, cols: Math.max(...lines.map((l) => l.length)) };
  });
  const cols = Math.max(...sized.map((p) => p.col + p.cols));
  const rows = Math.max(...sized.map((p) => p.row + p.lines.length));
  const out = Array.from({ length: rows }, () => Array<string>(cols).fill(fill));
  for (const p of sized)
    for (let r = 0; r < p.lines.length; r++) for (let c = 0; c < p.cols; c++) out[p.row + r][p.col + c] = p.lines[r][c] ?? '.';
  return '\n' + out.map((r) => r.join('')).join('\n');
}

/** Characters that are neither tiles nor ledges become markers (things to place). */
const isMarker = (ch: string) => ch !== '.' && ch !== '=' && !(ch in TILE_TYPES);

export class TileMap {
  readonly cols: number;
  readonly rows: number;
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
  /**
   * Ground-top runs and ledges. Ids never change (code may keep them); when tiles
   * change, runs are reshaped in place, new ones are added at the end, and runs
   * that disappear are left with zero width.
   */
  readonly surfaces: Surface[] = [];
  /** Bumped whenever tiles change; `changes` says which columns, so a renderer can redraw just those. */
  version = 0;
  readonly changes: { v: number; c0: number; c1: number }[] = [];
  readonly ledges: Surface[] = [];
  readonly markers: Marker[] = [];
  private ledgeCols?: Map<number, Surface[]>;

  /**
   * Ledges something at this x could land on (same order as \`ledges\`). Moving
   * things ask for these instead of checking every ledge in the world.
   */
  ledgesAt(x: number): Surface[] {
    if (!this.ledgeCols) this.ledgeCols = bucketSurfaces(this.ledges);
    return this.ledgeCols.get(Math.floor(x / SURFACE_COL)) ?? NONE;
  }
  /** For each cell whose top is walkable ground, the surface it belongs to. */
  private topAt: Int32Array;

  constructor(grid: string, extraLedges: LedgeSpec[] = []) {
    // Only the line break right after the opening backtick is skipped: blank rows at the top are sky.
    const lines = gridLines(grid);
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
    for (const l of extraLedges) this.ledges.push({ id: 0, x: l.x, y: l.y, w: l.w, floor: false, style: l.style, vine: l.vine });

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

  /**
   * Change tiles (0 = empty) and reshape the walkable runs around them. Used for
   * gates that open, and anything else that changes the ground later.
   */
  setTiles(cells: [number, number][], id: number) {
    if (!cells.length) return;
    const rows = new Set<number>();
    let c0 = Infinity;
    let c1 = -Infinity;
    for (const [c, r] of cells) {
      if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) continue;
      this.data[r * this.cols + c] = id;
      rows.add(r);
      rows.add(r + 1); // the cell below may now have open air above it
      c0 = Math.min(c0, c);
      c1 = Math.max(c1, c);
    }
    for (const r of rows) if (r < this.rows) this.rebuildRow(r);
    this.version++;
    this.changes.push({ v: this.version, c0, c1 });
  }

  /** Recompute the ground-top runs of one row, keeping existing surface ids where it can. */
  private rebuildRow(r: number) {
    const old = this.surfaces.filter((s) => s.floor && s.y === r * TS && s.w > 0);
    for (let c = 0; c < this.cols; c++) this.topAt[r * this.cols + c] = -1;
    const runs: [number, number][] = [];
    let start = -1;
    for (let c = 0; c <= this.cols; c++) {
      const top = c < this.cols && this.solid(c, r) && !this.solid(c, r - 1);
      if (top && start < 0) start = c;
      if (!top && start >= 0) {
        runs.push([start, c]);
        start = -1;
      }
    }
    runs.forEach(([a, b], i) => {
      let s = old[i];
      if (!s) {
        s = { id: this.surfaces.length + 1, x: 0, y: r * TS, w: 0, floor: true };
        this.surfaces.push(s);
      }
      s.x = a * TS;
      s.w = (b - a) * TS;
      for (let k = a; k < b; k++) this.topAt[r * this.cols + k] = s.id - 1;
    });
    for (let i = runs.length; i < old.length; i++) old[i].w = 0;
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

/** Column width for bucketing surfaces by x. */
export const SURFACE_COL = 128;
const NONE: Surface[] = [];
/**
 * Surfaces bucketed by column: each goes in every column it could be landed on
 * from (its span plus the 8 px landing allowance, plus a step's worth of slack).
 */
export function bucketSurfaces(list: readonly Surface[]): Map<number, Surface[]> {
  const cols = new Map<number, Surface[]>();
  for (const s of list) {
    const c0 = Math.floor((s.x - 8 - 64) / SURFACE_COL);
    const c1 = Math.floor((s.x + s.w + 8 + 64) / SURFACE_COL);
    for (let c = c0; c <= c1; c++) {
      let b = cols.get(c);
      if (!b) cols.set(c, (b = []));
      b.push(s);
    }
  }
  return cols;
}
