import { describe, expect, it } from "vitest";
import { strings } from "../strings";
import { pickFresh, pickLine } from "./line";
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

describe("pickFresh", () => {
  /** Plays 200 rounds from 6 lines, with picks as uneven as real walks. */
  const play = () => {
    let used: number[] = [];
    return Array.from({ length: 200 }, (_, i) => {
      const next = pickFresh(used, 6, i * i * 7 + (i % 3));
      used = next.used;
      return next.index;
    });
  };

  it("shows every line once before any comes back", () => {
    const shown = play();
    for (let i = 0; i + 6 <= shown.length; i += 6)
      expect(new Set(shown.slice(i, i + 6)).size).toBe(6);
  });

  it("never shows the same line twice in a row, even when it starts over", () => {
    const shown = play();
    expect(shown.filter((line, i) => line === shown[i - 1])).toEqual([]);
  });

  it("starts with the line that the pick gives, and copes with a single line", () => {
    expect(pickFresh([], 6, 8).index).toBe(2);
    expect(pickFresh([0], 1, 5).index).toBe(0);
  });
});

describe("the lines", () => {
  const groups = { success: strings.success, ...strings.lines };
  it.each(Object.entries(groups))("%s has enough different ones, short enough to fit", (about, lines) => {
    expect(lines.length).toBeGreaterThanOrEqual(about === "left" ? 3 : 8);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.filter((l) => l.length > 60)).toEqual([]);
  });
});
