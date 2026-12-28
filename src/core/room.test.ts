import { describe, expect, it } from "vitest";
import {
  DAILY_LEVEL,
  bumps,
  difficulty,
  generateRoom,
  reachedCandle,
  wallRoutes,
  type Item,
  type Room,
} from "./room";

const seeds = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`);

const groups = [
  { name: "1,000 daily seeds", level: DAILY_LEVEL, seeds: seeds("daily", 1000) },
  ...[1, 5, 11, 20].map((level) => ({
    name: `200 seeds at level ${level}`,
    level,
    seeds: seeds("run", 200),
  })),
];

function overlaps(a: Item, b: Item): boolean {
  return (
    a.col < b.col + b.w &&
    b.col < a.col + a.w &&
    a.row < b.row + b.h &&
    b.row < a.row + a.h
  );
}

describe("difficulty", () => {
  it("starts with 7 items and adds 2 every 3 levels, up to 13", () => {
    const items = [1, 2, 3, 4, 5, 7, 10, 11, 50].map((n) => difficulty(n).items);
    expect(items).toEqual([7, 7, 8, 9, 9, 11, 13, 13, 13]);
  });
});

describe("generateRoom", () => {
  it("matches the known-good daily-1 room in SPEC section 3", () => {
    const items = generateRoom("daily-1", 5).items.map(
      (i) => `${i.kind} ${i.col} ${i.row} ${i.w} ${i.h}`,
    );
    expect(items).toEqual([
      "bucket 0 10 1 1",
      "fan 8 7 2 2",
      "table 0 5 2 3",
      "plant 4 5 2 2",
      "dog 6 1 1 2",
      "fan 6 4 2 2",
      "chair 1 11 1 1",
      "plant 2 9 2 2",
      "chair 8 12 1 1",
    ]);
  });

  describe.each(groups)("$name", ({ level, seeds }) => {
    /** Checks every seed, so a failure lists all the seeds that broke. */
    const expectAll = (holds: (room: Room) => boolean) => {
      const failing = seeds
        .filter((seed) => !holds(generateRoom(seed, level)))
        .map((seed) => `${seed} @ level ${level}`);
      expect(failing).toEqual([]);
    };

    it("has a solution with no bumps", () => {
      expectAll((r) => bumps(r.solution, r.items).length === 0);
    });

    it("has a solution from the bed to the candle", () => {
      expectAll(
        (r) =>
          r.solution[0].x === r.start.x &&
          r.solution[0].y === r.start.y &&
          reachedCandle(r.solution[r.solution.length - 1], r),
      );
    });

    it("blocks the straight line", () => {
      expectAll((r) => bumps([r.start, r.candle], r.items).length > 0);
    });

    it("blocks both wall routes", () => {
      expectAll((r) => {
        const routes = wallRoutes(r);
        return (
          routes.length === 2 &&
          routes.every((route) => bumps(route, r.items).length > 0)
        );
      });
    });

    it("has no overlapping items", () => {
      expectAll((r) =>
        r.items.every((a, i) =>
          r.items.slice(i + 1).every((b) => !overlaps(a, b)),
        ),
      );
    });

    it("gives the same room for the same seed", () => {
      expectAll(
        (r) =>
          JSON.stringify(r) === JSON.stringify(generateRoom(r.seed, r.level)),
      );
    });
  });
});

describe("bumps", () => {
  // Covers x 41-49, y 71-79 once inset.
  const bucket: Item = { id: 0, kind: "bucket", col: 4, row: 7, w: 1, h: 1 };

  it("counts a fast flick across one small item", () => {
    const hits = bumps([{ x: 5, y: 75 }, { x: 95, y: 75 }], [bucket]);
    expect(hits).toHaveLength(1);
    expect(hits[0].item).toBe(bucket);
    expect(hits[0].at.x).toBeCloseTo(41);
    expect(hits[0].at.y).toBeCloseTo(75);
  });

  it("counts an item once when the path enters it twice", () => {
    const path = [
      { x: 30, y: 75 },
      { x: 45, y: 75 },
      { x: 60, y: 75 },
      { x: 45, y: 75 },
      { x: 30, y: 75 },
    ];
    expect(bumps(path, [bucket])).toHaveLength(1);
  });
});
