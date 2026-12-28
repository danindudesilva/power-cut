import { describe, expect, it } from "vitest";
import { buildWalk } from "./game";
import { DAILY_LEVEL, generateRoom, type Item, type Kind, type Point } from "./room";
import { shareCard, shareText } from "./share";

const URL = "https://example.com/";
const item = (id: number, kind: Kind, row: number, col = 4): Item => ({ id, kind, col, row, w: 1, h: 1 });
const up: Point[] = [{ x: 45, y: 140 }, { x: 45, y: 5 }];
const room = generateRoom("daily-12", DAILY_LEVEL);
const walk = (items: Item[], end: "candle" | "timeout" | "satDown" | "left", ms: number, path = up) =>
  buildWalk({ ...room, items }, path, end, ms, 3);
const text = (w: ReturnType<typeof walk>) => shareText(shareCard(w, 12), URL);

describe("shareText", () => {
  it("lists the bumps in order", () => {
    expect(text(walk([item(0, "chair", 3), item(1, "dog", 9)], "candle", 4149))).toBe(
      "Power Cut #12\n🛏️ 💥🐕 💥🪑 🕯️\n2 bumps in 4.1s\nhttps://example.com/",
    );
  });

  it("sparkles for a clean walk", () => {
    expect(text(walk([], "candle", 2900))).toBe(
      "Power Cut #12\n🛏️ ✨ 🕯️\nNo bumps in 2.9s\nhttps://example.com/",
    );
  });

  it("ends in the dark for a failed walk", () => {
    expect(text(walk([item(0, "bucket", 9)], "timeout", 10000))).toBe(
      "Power Cut #12\n🛏️ 💥🪣 🌑\n1 bump in 10.0s\nhttps://example.com/",
    );
    expect(text(walk([], "satDown", 700))).toBe(
      "Power Cut #12\n🛏️ 🌑\nNo bumps in 0.7s\nhttps://example.com/",
    );
    expect(text(walk([], "left", 0, [room.start]))).toBe(
      "Power Cut #12\n🛏️ 🌑\nNever left the bed\nhttps://example.com/",
    );
  });
});

describe("what sharing gives away", () => {
  it("is identical for two different layouts with the same outcome", () => {
    const here = walk([item(0, "dog", 9, 4), item(1, "chair", 3, 4)], "candle", 4100);
    const there = walk([item(0, "dog", 11, 7), item(1, "chair", 1, 1)], "candle", 4100, [
      { x: 85, y: 140 },
      { x: 75, y: 100 },
      { x: 15, y: 25 },
      { x: 15, y: 5 },
    ]);
    expect(there.bumps).toHaveLength(2);
    expect(shareCard(there, 12)).toEqual(shareCard(here, 12));
    expect(text(there)).toBe(text(here));
  });

  it("holds only the day, the outcome, the time and what was hit", () => {
    const card = shareCard(walk([item(0, "dog", 9)], "candle", 4100), 12);
    expect(card).toEqual({ day: 12, end: "candle", ms: 4100, hits: ["dog"] });
  });
});
