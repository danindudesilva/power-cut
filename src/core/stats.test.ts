import { describe, expect, it } from "vitest";
import { RUN_LEVELS_KEPT, SESSION_GAP_MS } from "./config";
import { newRun, update, type State } from "./game";
import { difficulty } from "./room";
import { emptyStats, countShare, countWalk, visit, type Stats } from "./stats";

const T = 1_800_000_000_000;
const none = emptyStats();

/** Plays one room and counts it. Winning drags along the solution; losing lets the time run out. */
function room(stats: Stats, state: State, win: boolean, day = 5, at = T) {
  const { viewMs, walkMs } = difficulty(state.level);
  let s = update(state, { type: "lightsOn" }, 0);
  s = update(s, { type: "tick" }, viewMs);
  s = update(s, { type: "down", id: 1, at: s.room.start }, viewMs);
  const after = win
    ? update(s, { type: "move", id: 1, points: s.room.solution }, viewMs + 1000)
    : update(s, { type: "tick" }, viewMs + walkMs);
  const counted = countWalk(stats, s, after, day, at);
  const result = update(after, { type: "tick" }, viewMs + 99999);
  expect(countWalk(counted, after, result, day, at)).toBe(counted);
  return { stats: counted, state: update(result, { type: "next", seed: `n${state.level}` }, viewMs + 99999) };
}

describe("sessions", () => {
  it("counts the first visit, and another after a long break", () => {
    const one = visit(none, T);
    expect(one).toMatchObject({ sessions: 1, lastSeen: T });
    expect(visit(one, T + SESSION_GAP_MS - 1).sessions).toBe(1);
    expect(visit(one, T + SESSION_GAP_MS).sessions).toBe(2);
  });

  it("keeps one long sitting as one session", () => {
    let s = visit(none, T);
    for (let i = 1; i <= 10; i++) s = visit(s, T + (i * SESSION_GAP_MS) / 2);
    expect(s.sessions).toBe(1);
  });

  it("survives the clock going back", () => {
    expect(visit(visit(none, T), T - 9 * SESSION_GAP_MS)).toMatchObject({ sessions: 1 });
  });
});

describe("rooms and runs", () => {
  it("counts rooms, distinct days and the level each run reached", () => {
    let g = { stats: visit(none, T), state: newRun("a") };
    g = room(g.stats, g.state, true, 5);
    g = room(g.stats, g.state, true, 5);
    g = room(g.stats, g.state, false, 6);
    expect(g.stats).toMatchObject({ rooms: 3, days: 2, runs: 1, levels: [3] });
    g = room(g.stats, newRun("b"), false, 6);
    g = room(g.stats, g.state, false, 6);
    expect(g.stats).toMatchObject({ rooms: 5, days: 2, runs: 2, levels: [3, 1] });
  });

  it("counts the rooms of the first session separately", () => {
    let g = { stats: visit(none, T), state: newRun("a") };
    g = room(g.stats, g.state, true);
    g = room(g.stats, g.state, true);
    g = room(g.stats, g.state, true, 5, T + 2 * SESSION_GAP_MS);
    expect(g.stats).toMatchObject({ rooms: 3, firstSessionRooms: 2, sessions: 2 });
  });

  it("counts a daily room as a room, not as a run", async () => {
    const { dailyReady } = await import("./game");
    expect(room(visit(none, T), dailyReady(5, 0), true).stats).toMatchObject({
      rooms: 1,
      runs: 0,
      levels: [],
    });
  });

  it("keeps counting runs after it stops keeping old levels", () => {
    let stats = visit(none, T);
    for (let i = 0; i < RUN_LEVELS_KEPT + 5; i++) stats = room(stats, newRun("a"), false).stats;
    expect(stats.runs).toBe(RUN_LEVELS_KEPT + 5);
    expect(stats.levels).toHaveLength(RUN_LEVELS_KEPT);
  });

  it("counts share taps", () => {
    expect(countShare(countShare(none)).shares).toBe(2);
  });
});
