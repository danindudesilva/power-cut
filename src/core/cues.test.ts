import { describe, expect, it } from "vitest";
import { SKIP_GUARD_MS } from "./config";
import { cues, type Cue } from "./cues";
import { newRun, update, type GameEvent, type State } from "./game";
import { difficulty } from "./room";

const { viewMs } = difficulty(1);

/** Runs at 60 frames a second and collects every cue with its time. */
function listen(s: State, from: number, to: number) {
  const heard: { t: number; cue: Cue }[] = [];
  let before = s;
  let last = from;
  for (let t = from + 16; t <= to; t += 16) {
    const after = update(before, { type: "tick" }, t);
    heard.push(...cues(before, after, last, t).map((cue) => ({ t, cue })));
    before = after;
    last = t;
  }
  return heard;
}

const ready = newRun("test-1");
const { room } = ready;
const viewing = update(ready, { type: "lightsOn" }, 0);
const dark = update(viewing, { type: "tick" }, viewMs);
const walking = update(dark, { type: "down", id: 1, at: room.start }, viewMs + 100);
const T = viewMs + 1000;
const drag = (points: GameEvent & { type: "move" }) => update(walking, points, T);
const straight = drag({ type: "move", id: 1, points: [room.candle] });

describe("cues", () => {
  it("clicks when the lights go on and winds down when they go out", () => {
    expect(cues(ready, viewing, 0, 0)).toEqual([{ type: "switch" }]);
    expect(cues(viewing, dark, 0, viewMs)).toEqual([{ type: "powerOut" }]);
    expect(cues(viewing, walking, 0, viewMs + 100)).toEqual([{ type: "powerOut" }]);
  });

  it("is silent while walking, even when the path hits something", () => {
    const hit = drag({ type: "move", id: 1, points: [{ x: room.candle.x, y: room.candle.y + 9 }] });
    expect(hit.phase).toBe("walking");
    expect(cues(dark, walking, viewMs, viewMs + 100)).toEqual([]);
    expect(cues(walking, hit, viewMs + 100, T)).toEqual([]);
  });

  it("thuds once per bump, on time, then chimes at the candle", () => {
    if (straight.phase !== "reveal") throw new Error("expected a reveal");
    const { replay } = straight.walk;
    expect(cues(walking, straight, T - 16, T)).toEqual([{ type: "switch" }]);
    const heard = listen(straight, T, T + replay.endMs + 100);
    expect(heard.map((h) => h.cue.type)).toEqual([...replay.bumps.map(() => "thud"), "chime"]);
    replay.bumps.forEach((b, i) => {
      expect(heard[i].t - T - b.atMs).toBeGreaterThanOrEqual(0);
      expect(heard[i].t - T - b.atMs).toBeLessThan(17);
    });
  });

  it("doesn't chime after a failed walk", () => {
    const lifted = update(walking, { type: "up", id: 1 }, T);
    const sat = update(lifted, { type: "tick" }, T + 800);
    expect(sat.phase).toBe("reveal");
    expect(listen(sat, T + 800, T + 9000)).toEqual([]);
  });

  it("plays a fanfare once, when a run with a new best ends", () => {
    if (straight.phase !== "reveal") throw new Error("expected a reveal");
    const reveal = { ...straight, lives: 0 };
    const over = update(reveal, { type: "skip" }, T + SKIP_GUARD_MS);
    expect(cues(reveal, over, T, T + 16, true)).toEqual([{ type: "newBest" }]);
    expect(cues(over, over, T + 16, T + 32, true)).toEqual([]);
    expect(cues(reveal, over, T, T + 16, false)).toEqual([]);
  });

  it("plays nothing more after a skip", () => {
    const skipped = update(straight, { type: "skip" }, T + SKIP_GUARD_MS);
    expect(skipped.phase).toBe("result");
    expect(cues(straight, skipped, T + SKIP_GUARD_MS - 10, T + 5000)).toEqual([]);
  });
});
