import { describe, expect, it } from "vitest";
import { pickLine } from "./line";
import { generateRoom } from "./room";

const [a, b] = generateRoom("daily-1", 5).items;
const at = { x: 0, y: 0 };
const bumpsOf = (...items: (typeof a)[]) => items.map((item) => ({ item, at }));

describe("pickLine", () => {
  it("picks by outcome", () => {
    expect(pickLine({ end: "candle", bumps: [], ms: 900, path: [] }).about).toBe("clean");
    expect(pickLine({ end: "candle", bumps: bumpsOf(a), ms: 900, path: [] }).about).toBe(a.kind);
  });

  it("talks about the failure even if there were bumps", () => {
    expect(pickLine({ end: "timeout", bumps: bumpsOf(a), ms: 10000, path: [] }).about).toBe("timeout");
    expect(pickLine({ end: "satDown", bumps: [], ms: 700, path: [] }).about).toBe("satDown");
  });

  it("gives every item that was hit and every line a turn, and the same answer each time", () => {
    const seen = new Set<string>();
    for (let ms = 1000; ms < 1200; ms++) {
      const walk = { end: "candle", bumps: bumpsOf(a, b), ms, path: [] } satisfies Parameters<typeof pickLine>[0];
      const line = pickLine(walk);
      expect(pickLine(walk)).toEqual(line);
      seen.add(`${line.about} ${line.pick % 3}`);
    }
    expect(seen.size).toBe(6);
  });

  it("varies after a timeout too, where the time is always the same", () => {
    const picks = [0, 1, 2].map(
      (n) => pickLine({ end: "timeout", bumps: bumpsOf(a, b, a).slice(0, n), ms: 10000, path: [] }).pick % 3,
    );
    expect(new Set(picks).size).toBe(3);
  });
});
