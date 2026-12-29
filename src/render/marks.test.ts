import { describe, expect, it } from "vitest";
import { buildReplay } from "../core/replay";
import { bumps, generateRoom, itemRect, type Item, type Point } from "../core/room";
import { placeMarks } from "./marks";
import { MARK } from "./theme";

const item = (id: number, col: number, row: number, w = 1, h = 1): Item => ({ id, kind: "chair", col, row, w, h });
const touches = (p: Point, i: Item) => {
  const r = itemRect(i);
  const x = Math.min(Math.max(p.x, r.left), r.right);
  const y = Math.min(Math.max(p.y, r.top), r.bottom);
  return Math.hypot(p.x - x, p.y - y) < MARK.size;
};
const place = (path: Point[], items: Item[], candle: Point) =>
  placeMarks(buildReplay(path, bumps(path, items)).bumps, items, candle);
const far = { x: 95, y: 5 };

describe("placeMarks", () => {
  it("keeps off the item beside the one that was hit", () => {
    const hit = item(1, 4, 7, 2, 2);
    // Things on both sides, where a star would otherwise go.
    const others = [item(2, 3, 9), item(3, 6, 9)];
    const [star] = place([{ x: 50, y: 120 }, { x: 50, y: 60 }], [hit, ...others], far);
    for (const other of others) expect(touches(star, other)).toBe(false);
  });

  it("almost never covers something that wasn't hit, a candle or another star", () => {
    let stars = 0;
    const bad: string[] = [];
    for (let n = 0; n < 400; n++) {
      const room = generateRoom(`marks-${n}`, 1 + (n % 12));
      const path = [room.start, room.candle];
      const hits = bumps(path, room.items);
      const spots = place(path, room.items, room.candle);
      expect(spots).toHaveLength(hits.length);
      spots.forEach((p, i) => {
        stars++;
        expect(p.x).toBeGreaterThanOrEqual(MARK.size);
        expect(p.x).toBeLessThanOrEqual(100 - MARK.size);
        expect(p.y).toBeGreaterThanOrEqual(MARK.size);
        expect(p.y).toBeLessThanOrEqual(150 - MARK.size);
        const wrong = room.items.some((o) => o.id !== hits[i].item.id && touches(p, o));
        const onCandle = Math.hypot(p.x - room.candle.x, p.y - room.candle.y) < MARK.size;
        const onStar = spots.slice(0, i).some((q) => Math.hypot(p.x - q.x, p.y - q.y) < MARK.size * 2);
        if (wrong || onCandle || onStar) bad.push(`marks-${n} star ${i + 1}`);
      });
    }
    expect(bad.length / stars, bad.slice(0, 8).join(", ")).toBeLessThan(0.05);
  });
});
