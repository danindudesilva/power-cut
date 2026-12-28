import { describe, expect, it } from "vitest";
import { emptySave, parseSave, type Save } from "./save";

const full: Save = {
  version: 1,
  settings: { muted: true },
  best: 7,
  streak: { count: 3, day: 12 },
  stats: {
    sessions: 4,
    lastSeen: 1_800_000_000_000,
    days: 3,
    lastDay: -2,
    rooms: 20,
    firstSessionRooms: 6,
    runs: 5,
    levels: [3, 1, 7],
    shares: 2,
  },
  daily: {
    day: 12,
    leaves: 1,
    lit: false,
    walk: { path: [{ x: 50, y: 140 }, { x: 50.123456789, y: 9 }], end: "candle", ms: 4123.4 },
  },
};

describe("parseSave", () => {
  it("reads back exactly what was saved", () => {
    expect(parseSave(JSON.stringify(full))).toEqual(full);
    expect(parseSave(JSON.stringify(emptySave()))).toEqual(emptySave());
  });

  it("keeps the mute setting saved by the previous version of the game", () => {
    expect(parseSave('{"version":1,"settings":{"muted":true}}')).toEqual({
      ...emptySave(),
      settings: { muted: true },
    });
  });

  it.each([
    null,
    "",
    "{",
    "null",
    "[]",
    "42",
    '"hello"',
    "{}",
    JSON.stringify({ ...full, version: 2 }),
    JSON.stringify({ ...full, settings: { muted: "yes" } }),
    JSON.stringify({ ...full, best: -1 }),
    JSON.stringify({ ...full, best: null }),
    JSON.stringify({ ...full, streak: { count: 1.5, day: 1 } }),
    JSON.stringify({ ...full, streak: [] }),
    JSON.stringify({ ...full, stats: null }),
    JSON.stringify({ ...full, stats: { ...full.stats, rooms: "20" } }),
    JSON.stringify({ ...full, stats: { ...full.stats, levels: [1, null] } }),
    JSON.stringify({ ...full, daily: { ...full.daily, day: "12" } }),
    JSON.stringify({ ...full, daily: { ...full.daily, lit: 1 } }),
    JSON.stringify({ ...full, daily: { ...full.daily, walk: { path: [], end: "candle", ms: 1 } } }),
    JSON.stringify({ ...full, daily: { ...full.daily, walk: { path: [{ x: 1 }], end: "candle", ms: 1 } } }),
    JSON.stringify({ ...full, daily: { ...full.daily, walk: { path: [{ x: 1, y: 1 }], end: "won", ms: 1 } } }),
  ])("starts fresh from broken data: %s", (text) => {
    expect(parseSave(text)).toEqual(emptySave());
  });
});
