// Power Cut: deterministic room generation and collision rules.
// Pure logic: no DOM, no Date, no Math.random. Same seed + level = same room, everywhere.
// World units: 100 x 150 (portrait). One grid cell = 10 x 10 units.

export const GENERATOR_VERSION = 2; // Bump when output changes: it changes every daily room.
export const COLS = 10;
export const ROWS = 15;
export const CELL = 10;
export const ITEM_INSET = 1; // Visual and collision gap around furniture, in units.
export const CANDLE_RADIUS = 7; // Reaching this close to the candle wins, in units.

export type Point = { x: number; y: number };
export type Kind =
  | "table"
  | "sofa"
  | "cupboard"
  | "bicycle"
  | "dog"
  | "chair"
  | "plant"
  | "fan"
  | "bucket";
/** Position and size are in grid cells, measured from the top left. */
export type Item = {
  id: number;
  kind: Kind;
  col: number;
  row: number;
  w: number;
  h: number;
};
export type Room = {
  seed: string;
  level: number;
  items: Item[];
  bed: { col: number; row: number; w: number; h: number };
  start: Point;
  candle: Point;
  /** One guaranteed clear route, for tests and the "show me" hint. Never show before the reveal. */
  solution: Point[];
};

const SIZES: Record<Kind, [number, number]> = {
  table: [3, 2],
  sofa: [4, 2],
  cupboard: [2, 2],
  bicycle: [3, 1],
  dog: [2, 1],
  chair: [1, 1],
  plant: [2, 2],
  fan: [2, 2],
  bucket: [1, 1],
};
const KINDS = Object.keys(SIZES) as Kind[];

/** Level 1 is the easiest. The daily room uses DAILY_LEVEL. */
export const DAILY_LEVEL = 5;
export function difficulty(level: number): {
  items: number;
  viewMs: number;
  walkMs: number;
} {
  const n = Math.max(1, Math.floor(level));
  return {
    items: Math.min(7 + Math.floor(((n - 1) * 2) / 3), 13),
    viewMs: Math.max(3000 - (n - 1) * 150, 1500),
    walkMs: 10000,
  };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const centre = (col: number, row: number): Point => ({
  x: (col + 0.5) * CELL,
  y: (row + 0.5) * CELL,
});

export function itemRect(i: Item) {
  return {
    left: i.col * CELL + ITEM_INSET,
    top: i.row * CELL + ITEM_INSET,
    right: (i.col + i.w) * CELL - ITEM_INSET,
    bottom: (i.row + i.h) * CELL - ITEM_INSET,
  };
}

/** Where along a->b (0..1) the segment first enters the item, or null. Catches fast drags. */
export function segmentEntry(a: Point, b: Point, item: Item): number | null {
  const r = itemRect(item);
  let t0 = 0,
    t1 = 1;
  const sides: [number, number, number, number][] = [
    [a.x, b.x - a.x, r.left, r.right],
    [a.y, b.y - a.y, r.top, r.bottom],
  ];
  for (const [p, d, lo, hi] of sides) {
    if (d === 0) {
      if (p < lo || p > hi) return null;
      continue;
    }
    const u = (lo - p) / d,
      v = (hi - p) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return null;
  }
  return t0;
}

/** Items hit, in the order they were hit. Each item counts once per walk. */
export function bumps(
  path: Point[],
  items: Item[],
): { item: Item; at: Point }[] {
  const seen = new Set<number>();
  const out: { item: Item; at: Point }[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    items
      .filter((it) => !seen.has(it.id))
      .map((item) => ({ item, t: segmentEntry(a, b, item) }))
      .filter((h): h is { item: Item; t: number } => h.t !== null)
      .sort((p, q) => p.t - q.t || p.item.id - q.item.id)
      .forEach(({ item, t }) => {
        seen.add(item.id);
        out.push({
          item,
          at: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        });
      });
  }
  return out;
}

export function reachedCandle(p: Point, room: Room): boolean {
  return Math.hypot(p.x - room.candle.x, p.y - room.candle.y) <= CANDLE_RADIUS;
}

function solve(
  blocked: boolean[][],
  from: [number, number],
  to: [number, number],
): Point[] | null {
  const prev = new Map<string, [number, number] | null>([[from.join(), null]]);
  const queue: [number, number][] = [from];
  for (let q = 0; q < queue.length; q++) {
    const cur = queue[q];
    if (cur[0] === to[0] && cur[1] === to[1]) {
      const path: Point[] = [];
      for (
        let c: [number, number] | null = cur;
        c;
        c = prev.get(c.join()) ?? null
      )
        path.push(centre(c[0], c[1]));
      return path.reverse();
    }
    for (const [dc, dr] of [
      [0, -1],
      [-1, 0],
      [1, 0],
      [0, 1],
    ]) {
      const c = cur[0] + dc,
        r = cur[1] + dr;
      if (
        c < 0 ||
        r < 0 ||
        c >= COLS ||
        r >= ROWS ||
        blocked[r][c] ||
        prev.has(`${c},${r}`)
      )
        continue;
      prev.set(`${c},${r}`, cur);
      queue.push([c, r]);
    }
  }
  return null;
}

/** The two lazy strategies a room must defeat: hug the left wall, hug the right wall. */
export function wallRoutes(room: Pick<Room, "start" | "candle">): Point[][] {
  return [CELL / 2, COLS * CELL - CELL / 2].map((x) => [
    room.start,
    { x, y: room.start.y },
    { x, y: room.candle.y },
    room.candle,
  ]);
}

function attempt(seed: string, level: number, tryNo: number): Room | null {
  const rand = rng(hash(`v${GENERATOR_VERSION}|${seed}|${level}|${tryNo}`));
  const int = (lo: number, hi: number) =>
    lo + Math.floor(rand() * (hi - lo + 1));
  const bed = { col: int(1, 7), row: 13, w: 2, h: 2 };
  const candleCol = int(1, 8);
  const start = { x: (bed.col + 1) * CELL, y: 14 * CELL };
  const candle = centre(candleCol, 0);
  const blocked = Array.from({ length: ROWS }, () =>
    new Array<boolean>(COLS).fill(false),
  );
  const items: Item[] = [];

  const place = (
    kind: Kind,
    turn: boolean,
    col: number,
    row: number,
  ): boolean => {
    const [a, b] = SIZES[kind];
    const [w, h] = turn ? [b, a] : [a, b];
    // Rows 0 and 13-14 stay clear so the bed and candle are never boxed in.
    if (col < 0 || col + w > COLS || row < 1 || row + h > 13) return false;
    for (let r = row; r < row + h; r++)
      for (let c = col; c < col + w; c++) if (blocked[r][c]) return false;
    for (let r = row; r < row + h; r++)
      for (let c = col; c < col + w; c++) blocked[r][c] = true;
    items.push({ id: items.length, kind, col, row, w, h });
    return true;
  };
  const randomKind = (): [Kind, boolean, number, number] => {
    const kind = KINDS[int(0, KINDS.length - 1)];
    const turn = rand() < 0.5;
    const [a, b] = SIZES[kind];
    return turn ? [kind, turn, b, a] : [kind, turn, a, b];
  };

  // One item against each side wall, so wall-hugging fails.
  {
    const [k, t] = randomKind();
    if (!place(k, t, 0, int(2, 10))) return null;
  }
  {
    const [k, t, w] = randomKind();
    if (!place(k, t, COLS - w, int(2, 10))) return null;
  }
  const target = difficulty(level).items;
  for (let i = 0; i < 200 && items.length < target; i++) {
    const [k, t, w, h] = randomKind();
    place(k, t, int(0, COLS - w), int(1, 13 - h));
  }
  if (items.length < target) return null;

  const solution = solve(blocked, [bed.col, 13], [candleCol, 0]);
  if (!solution) return null;
  solution[0] = start;
  const room: Room = { seed, level, items, bed, start, candle, solution };
  if (bumps(solution, items).length > 0) return null;
  if (bumps([start, candle], items).length === 0) return null;
  if (wallRoutes(room).some((r) => bumps(r, items).length === 0)) return null;
  return room;
}

export function generateRoom(seed: string, level: number): Room {
  for (let t = 0; t < 5000; t++) {
    const room = attempt(seed, level, t);
    if (room) return room;
  }
  throw new Error(`No valid room for seed "${seed}" at level ${level}`);
}
