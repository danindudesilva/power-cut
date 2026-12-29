import { describe, expect, it } from "vitest";
import { strings } from "../strings";
import { ALMOST_DISTANCE, BARELY_DISTANCE, FAST_WALK_MS, SLOW_WALK_MS } from "./config";
import { pickFresh, pickLine } from "./line";
import { generateRoom } from "./room";

const [a, b] = generateRoom("daily-1", 5).items;
const at = { x: 0, y: 0 };
const bumpsOf = (...items: (typeof a)[]) => items.map((item) => ({ item, at }));
const candle = { x: 50, y: 10 };
const bed = { x: 50, y: 140 };
type Walked = Parameters<typeof pickLine>[0];
/** An ordinary clean walk, unless told otherwise. */
const pick = (walk: Partial<Walked> = {}) =>
  pickLine({ end: "candle", bumps: [], ms: 4000, path: [bed, candle], ...walk }, candle);

describe("pickLine", () => {
  it("knows a quick clean walk from an ordinary one and a slow one", () => {
    expect(pick({ ms: FAST_WALK_MS - 1 }).about).toBe("cleanFast");
    expect(pick({ ms: FAST_WALK_MS }).about).toBe("clean");
    expect(pick({ ms: SLOW_WALK_MS - 1 }).about).toBe("clean");
    expect(pick({ ms: SLOW_WALK_MS }).about).toBe("cleanSlow");
  });

  it("talks about what was hit, or about the mess when there was a lot", () => {
    expect(pick({ bumps: bumpsOf(a) }).about).toBe(a.kind);
    expect(pick({ bumps: bumpsOf(a, b) }).about).not.toBe("many");
    expect(pick({ bumps: bumpsOf(a, b, a) }).about).toBe("many");
    expect(pick({ bumps: bumpsOf(a, b, a), ms: FAST_WALK_MS - 1 }).about).toBe("many");
  });

  it("talks about the failure even if there were bumps", () => {
    const path = [bed, { x: 50, y: 75 }];
    expect(pick({ end: "timeout", bumps: bumpsOf(a), ms: 10000, path }).about).toBe("timeout");
    expect(pick({ end: "satDown", bumps: bumpsOf(a, b, a), path }).about).toBe("satDown");
  });

  it("knows how far a failed walk got", () => {
    const near = [bed, { x: 50, y: candle.y + ALMOST_DISTANCE - 1 }];
    const start = [bed, { x: 50, y: bed.y - BARELY_DISTANCE + 1 }];
    expect(pick({ end: "timeout", path: near }).about).toBe("almost");
    expect(pick({ end: "satDown", path: near }).about).toBe("almost");
    expect(pick({ end: "satDown", path: start }).about).toBe("barely");
    expect(pick({ end: "satDown", path: [bed] }).about).toBe("barely");
    expect(pick({ end: "timeout", path: start }).about).toBe("timeout");
    expect(pick({ end: "left", path: [bed] }).about).toBe("left");
  });

  it.each([
    ["ordinary", FAST_WALK_MS, [a.kind, b.kind]],
    ["quick", 1000, [a.kind, b.kind, "rushed"]],
  ])("gives everything in %s bumpy walks a turn, and the same answer each time", (_, from, abouts) => {
    const seen = new Set<string>();
    for (let ms = from; ms < from + 200; ms++) {
      const walk = { bumps: bumpsOf(a, b), ms };
      const line = pick(walk);
      expect(pick(walk)).toEqual(line);
      seen.add(`${line.about} ${line.pick % 8}`);
    }
    expect(seen.size).toBe(abouts.length * 8);
  });

  it("varies after a timeout too, where the time is always the same", () => {
    const picks = [0, 1, 2].map((n) => pick({ end: "timeout", bumps: bumpsOf(a, b, a).slice(0, n), ms: 10000 }).pick % 3);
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
  const titles = Object.entries(strings.titles).map(([about, all]) => [`${about} title`, all] as const);
  const groups = { ...Object.fromEntries(titles), ...strings.lines };
  it.each(Object.entries(groups))("%s has enough different ones, short enough to fit", (about, lines) => {
    expect(lines.length).toBeGreaterThanOrEqual(about === "left" ? 3 : about.endsWith("title") ? 5 : 8);
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.filter((l) => l.length > 60)).toEqual([]);
  });

  it("never uses the same words for two kinds of walk", () => {
    const all = Object.values(groups).flat();
    expect(all.filter((l, i) => all.indexOf(l) !== i)).toEqual([]);
  });
});
