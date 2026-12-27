import { describe, expect, it } from "vitest";
import {
  BUMP_PAUSE_MS,
  BUMP_PAUSE_TOTAL_MS,
  REPLAY_HOLD_MS,
  REPLAY_LEAD_MS,
  REPLAY_MAX_MS,
  REPLAY_MIN_MS,
} from "./config";
import { buildReplay, replayAt } from "./replay";
import { bumps, generateRoom, type Item, type Point } from "./room";

const box = (id: number, col: number, row: number): Item => ({
  id,
  kind: "bucket",
  col,
  row,
  w: 1,
  h: 1,
});
const line = (...xy: [number, number][]): Point[] => xy.map(([x, y]) => ({ x, y }));
const moving = (r: ReturnType<typeof buildReplay>) =>
  r.arriveMs - REPLAY_LEAD_MS - r.bumps.reduce((sum, b) => sum + b.pauseMs, 0);

describe("buildReplay", () => {
  it("keeps the moving time between 1.5 and 2.5 seconds", () => {
    const short = buildReplay(line([50, 140], [50, 139]), []);
    const long = buildReplay(line([5, 140], [95, 140], [5, 100], [95, 60], [5, 5]), []);
    expect(moving(short)).toBe(REPLAY_MIN_MS);
    expect(moving(long)).toBe(REPLAY_MAX_MS);
    const usual = moving(buildReplay(line([50, 140], [50, 5], [70, 5]), []));
    expect(usual).toBeGreaterThan(REPLAY_MIN_MS);
    expect(usual).toBeLessThan(REPLAY_MAX_MS);
  });

  it("stops at each bump, in order, at the place it happened", () => {
    const path = line([50, 140], [50, 5]);
    const items = [box(0, 4, 3), box(1, 5, 9)].map((i) => ({ ...i, col: 4, w: 2 }));
    const hits = bumps(path, items);
    const r = buildReplay(path, hits);
    expect(r.bumps.map((b) => b.item.id)).toEqual([1, 0]);
    r.bumps.forEach((b, i) => {
      expect(b.pauseMs).toBe(BUMP_PAUSE_MS);
      for (const ms of [b.atMs, b.atMs + b.pauseMs / 2, b.atMs + b.pauseMs]) {
        const f = replayAt(r, ms);
        expect(f.at.x).toBeCloseTo(hits[i].at.x);
        expect(f.at.y).toBeCloseTo(hits[i].at.y);
        expect(f.bumps).toBe(i + 1);
      }
      expect(replayAt(r, b.atMs - 1).bumps).toBe(i);
      expect(replayAt(r, b.atMs + 1).moving).toBe(false);
    });
  });

  it("finds the right place when the path crosses itself before the bump", () => {
    // Passes (30, 100) twice; the item is only entered on the last leg.
    const path = line([30, 140], [30, 60], [60, 60], [60, 100], [5, 100]);
    const items = [box(0, 1, 9)].map((i) => ({ ...i, row: 9, h: 2 }));
    const r = buildReplay(path, bumps(path, items));
    expect(r.bumps).toHaveLength(1);
    expect(r.bumps[0].distance).toBeCloseTo(80 + 30 + 40 + (60 - 19));
  });

  it("shortens the stops when there are many bumps", () => {
    const items = Array.from({ length: 11 }, (_, i) => box(i, 4, i + 1));
    const path = line([45, 140], [45, 5]);
    const r = buildReplay(path, bumps(path, items));
    expect(r.bumps).toHaveLength(11);
    const total = r.bumps.reduce((sum, b) => sum + b.pauseMs, 0);
    expect(total).toBeCloseTo(BUMP_PAUSE_TOTAL_MS);
  });

  it("holds for a beat at the end", () => {
    const r = buildReplay(line([50, 140], [50, 5]), []);
    expect(r.endMs).toBe(r.arriveMs + REPLAY_HOLD_MS);
  });
});

describe("replayAt", () => {
  const path = line([50, 140], [50, 80], [90, 80]);
  const r = buildReplay(path, []);

  it("waits at the start and stays at the end", () => {
    expect(replayAt(r, -5)).toMatchObject({ at: path[0], moving: false });
    expect(replayAt(r, REPLAY_LEAD_MS)).toMatchObject({ at: path[0] });
    expect(replayAt(r, r.arriveMs)).toMatchObject({ at: path[2], moving: false });
    expect(replayAt(r, 1e9)).toMatchObject({ at: path[2], moving: false });
  });

  it("moves at an even speed whatever the original speed was", () => {
    const half = REPLAY_LEAD_MS + (r.arriveMs - REPLAY_LEAD_MS) / 2;
    expect(replayAt(r, half).distance).toBeCloseTo(50);
    expect(replayAt(r, half).at.y).toBeCloseTo(90);
    // The same route with every event bunched up at the start of the drag.
    const bunched = buildReplay(
      line([50, 140], [50, 140], [50, 139.9], [50, 139.8], [50, 80], [90, 80]),
      [],
    );
    expect(replayAt(bunched, half).at.y).toBeCloseTo(90);
  });

  it("says which recorded points have been passed", () => {
    expect(replayAt(r, REPLAY_LEAD_MS + 10).passed).toBe(1);
    expect(replayAt(r, r.arriveMs - 10).passed).toBe(2);
    expect(replayAt(r, r.arriveMs).passed).toBe(3);
  });

  it("faces the way it walks", () => {
    expect(replayAt(r, REPLAY_LEAD_MS + 100).heading).toBeCloseTo(-Math.PI / 2);
    expect(replayAt(r, r.arriveMs - 100).heading).toBeCloseTo(0);
    expect(replayAt(r, r.endMs).heading).toBeCloseTo(0);
  });

  it("copes with a walk that never moved", () => {
    for (const still of [line([50, 140]), line([50, 140], [50, 140])]) {
      const s = buildReplay(still, []);
      expect(replayAt(s, s.arriveMs / 2).at).toEqual({ x: 50, y: 140 });
      expect(replayAt(s, 0).heading).toBeCloseTo(-Math.PI / 2);
    }
  });

  it("never jumps, goes back or gives a bad number on 200 real rooms", () => {
    for (let n = 1; n <= 200; n++) {
      const room = generateRoom(`replay-${n}`, 11);
      const route = [room.start, room.candle, room.start, room.candle];
      const replay = buildReplay(route, bumps(route, room.items));
      let before = replayAt(replay, 0);
      for (let ms = 16; ms <= replay.endMs; ms += 16) {
        const f = replayAt(replay, ms);
        const step = Math.hypot(f.at.x - before.at.x, f.at.y - before.at.y);
        expect(step).toBeLessThan(5);
        expect(f.distance).toBeGreaterThanOrEqual(before.distance);
        expect(Number.isFinite(f.heading)).toBe(true);
        before = f;
      }
      expect(before.bumps).toBe(replay.bumps.length);
    }
  });
});
