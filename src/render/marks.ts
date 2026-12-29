// Where the numbered stars go. A star on the wrong item would tell the wrong story.
import type { ReplayBump } from "../core/replay";
import { CELL, COLS, ROWS, itemRect, type Item, type Point } from "../core/room";
import { MARK } from "./theme";

const DIRECTIONS = 16;
const WALL = MARK.size + 0.8;

/** How far a star at this spot reaches into the item. 0 when it is clear. */
function overlap(p: Point, item: Item): number {
  const r = itemRect(item);
  const x = Math.min(Math.max(p.x, r.left), r.right);
  const y = Math.min(Math.max(p.y, r.top), r.bottom);
  return Math.max(0, MARK.size - Math.hypot(p.x - x, p.y - y));
}
const near = (p: Point, q: Point, reach: number) => Math.max(0, reach - Math.hypot(p.x - q.x, p.y - q.y));
const inside = (v: number, size: number) => Math.min(Math.max(v, WALL), size - WALL);

/**
 * One spot for each bump, in order. Tries places all around the bump and takes the one that covers
 * the least of anything else, then the closest, then the one most clearly off the item and the path.
 */
export function placeMarks(bumps: ReplayBump[], items: Item[], candle: Point): Point[] {
  const placed: Point[] = [];
  for (const { at, item, heading } of bumps) {
    const middle = { x: (item.col + item.w / 2) * CELL, y: (item.row + item.h / 2) * CELL };
    let best = { p: at, cost: Infinity };
    for (const [ring, offset] of MARK.offsets.entries())
      for (let i = 0; i < DIRECTIONS; i++) {
        const a = (i / DIRECTIONS) * Math.PI * 2;
        const p = {
          x: inside(at.x + Math.cos(a) * offset, COLS * CELL),
          y: inside(at.y + Math.sin(a) * offset, ROWS * CELL),
        };
        let covered = near(p, candle, MARK.size + 4);
        for (const other of items) covered += overlap(p, other) * (other.id === item.id ? 0.3 : 1);
        for (const star of placed) covered += near(p, star, MARK.size * 2);
        const clear = Math.hypot(p.x - middle.x, p.y - middle.y) - 6 * Math.abs(Math.cos(a - heading));
        const cost = covered * 100 + ring * 10 - clear;
        if (cost < best.cost) best = { p, cost };
      }
    placed.push(best.p);
  }
  return placed;
}
