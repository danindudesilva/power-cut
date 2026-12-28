import { describe, expect, it } from "vitest";
import {
  BED_PULSE_MS,
  LIFT_GRACE_MS,
  LIFT_RADIUS,
  SKIP_GUARD_MS,
  START_LIVES,
} from "./config";
import { newRun, update, type GameEvent, type State } from "./game";
import {
  COLS,
  CELL,
  ITEM_INSET,
  ROWS,
  bumps,
  difficulty,
  generateRoom,
  type Point,
} from "./room";

const SEED = "test-1";
const { viewMs, walkMs } = difficulty(1);
const T0 = 1000;
const DARK_AT = T0 + viewMs;
const WALK_AT = DARK_AT + 1000;

type Phase = State["phase"];
function as<P extends Phase>(s: State, phase: P): Extract<State, { phase: P }> {
  expect(s.phase).toBe(phase);
  return s as Extract<State, { phase: P }>;
}

/** Applies [time, event] pairs in order. */
const play = (s: State, ...steps: [number, GameEvent][]) =>
  steps.reduce((state, [t, e]) => update(state, e, t), s);

const tick: GameEvent = { type: "tick" };
const down = (at: Point, id = 1): GameEvent => ({ type: "down", id, at });
const move = (points: Point[], id = 1): GameEvent => ({ type: "move", id, points });
const up = (id = 1): GameEvent => ({ type: "up", id });
const hidden: GameEvent = { type: "hidden", seed: "test-hidden" };
const next: GameEvent = { type: "next", seed: "test-next" };

const ready = () => newRun(SEED);
const viewing = () => play(ready(), [T0, { type: "lightsOn" }]);
const dark = () => play(viewing(), [DARK_AT, tick]);
const start = ready().room.start;
const walking = () => play(dark(), [WALK_AT, down(start)]);
const outsideBed: Point = { x: start.x, y: 75 };
/** Finishes a walk along the given points, then goes to the result. */
const finish = (s: State, points: Point[]) =>
  play(s, [WALK_AT + 2000, move(points)], [WALK_AT + 2000 + SKIP_GUARD_MS, { type: "skip" }]);

describe("ready", () => {
  it("starts a run at level 1 with full lives and no score", () => {
    const s = as(ready(), "ready");
    expect(s).toMatchObject({ level: 1, lives: START_LIVES, score: 0 });
    expect(s.room).toEqual(generateRoom(SEED, 1));
  });

  it("turns the lights on when asked", () => {
    expect(as(viewing(), "viewing").since).toBe(T0);
  });

  it("ignores everything else", () => {
    const s = ready();
    for (const e of [tick, down(start), move([start]), up(), hidden, next])
      expect(update(s, e, 99999)).toBe(s);
  });
});

describe("viewing", () => {
  it("lasts exactly viewMs", () => {
    expect(play(viewing(), [DARK_AT - 1, tick]).phase).toBe("viewing");
    expect(as(dark(), "dark").since).toBe(DARK_AT);
  });

  it("starts the dark on time even when the tick is late", () => {
    expect(as(play(viewing(), [DARK_AT + 80, tick]), "dark").since).toBe(DARK_AT);
  });

  it("ignores touches, including a finger already resting on the bed", () => {
    const s = play(viewing(), [T0 + 10, down(start)]);
    expect(s).toEqual(viewing());
    const later = play(s, [DARK_AT, tick], [DARK_AT + 5, move([outsideBed])]);
    expect(later.phase).toBe("dark");
  });
});

describe("dark", () => {
  it("waits for the player without a time limit", () => {
    expect(play(dark(), [DARK_AT + 600000, tick]).phase).toBe("dark");
  });

  it("starts walking on a touch inside the bed, and starts the clock then", () => {
    const s = as(walking(), "walking");
    expect(s).toMatchObject({ startedAt: WALK_AT, pointer: 1, liftedAt: null });
    expect(s.path).toEqual([start]);
  });

  it("pulses the bed edge on a touch outside the bed", () => {
    const s = as(play(dark(), [WALK_AT, down(outsideBed)]), "dark");
    expect(s.pulseAt).toBe(WALK_AT);
  });

  it("doesn't restart a pulse that is still running", () => {
    const s = play(dark(), [WALK_AT, down(outsideBed)]);
    const during = play(s, [WALK_AT + BED_PULSE_MS - 1, down(outsideBed)]);
    expect(as(during, "dark").pulseAt).toBe(WALK_AT);
    const after = play(s, [WALK_AT + BED_PULSE_MS, down(outsideBed)]);
    expect(as(after, "dark").pulseAt).toBe(WALK_AT + BED_PULSE_MS);
  });

  it("doesn't start walking when a finger slides onto the bed", () => {
    const s = play(dark(), [WALK_AT, down(outsideBed)], [WALK_AT + 9, move([start])]);
    expect(s.phase).toBe("dark");
  });
});

describe("walking", () => {
  it("records every point of a move", () => {
    const a = { x: start.x, y: 138 };
    const b = { x: start.x, y: 136 };
    const s = as(play(walking(), [WALK_AT + 10, move([a, b])]), "walking");
    expect(s.path).toEqual([start, a, b]);
  });

  it("clamps points inside the walls, so the screen edge is no shortcut", () => {
    const s = as(
      play(walking(), [WALK_AT + 10, move([{ x: -20, y: 140 }, { x: 500, y: 999 }])]),
      "walking",
    );
    expect(s.path.slice(1)).toEqual([
      { x: ITEM_INSET, y: 140 },
      { x: COLS * CELL - ITEM_INSET, y: ROWS * CELL - ITEM_INSET },
    ]);
  });

  it.each([-5, COLS * CELL + 5])("bumps when hugging the edge at x=%i", (x) => {
    const { candle } = ready().room;
    const s = finish(walking(), [{ x, y: start.y }, { x, y: candle.y }, candle]);
    expect(as(s, "result").walk.bumps.length).toBeGreaterThan(0);
  });

  it("ignores a second finger", () => {
    const s = walking();
    const t = WALK_AT + 10;
    expect(update(s, down(start, 2), t)).toBe(s);
    expect(update(s, move([outsideBed], 2), t)).toBe(s);
    expect(update(s, up(2), t)).toBe(s);
  });

  it("gives no hint of a bump before the reveal", () => {
    const { candle } = ready().room;
    const nearCandle = { x: candle.x, y: candle.y + 9 };
    const s = as(play(walking(), [WALK_AT + 10, move([nearCandle])]), "walking");
    expect(s.lives).toBe(START_LIVES);
    expect(s).not.toHaveProperty("walk");
  });

  it("reveals at the first point close to the candle and drops the rest", () => {
    const { candle } = ready().room;
    const near = { x: candle.x, y: candle.y + 6 };
    const s = as(play(walking(), [WALK_AT + 1500, move([near, candle, start])]), "reveal");
    expect(s.walk).toMatchObject({ end: "candle", ms: 1500 });
    expect(s.walk.path).toEqual([start, near]);
  });

  it("ends when walkMs runs out", () => {
    const end = WALK_AT + walkMs;
    expect(play(walking(), [end - 1, tick]).phase).toBe("walking");
    const s = as(play(walking(), [end + 30, tick]), "reveal");
    expect(s.walk).toMatchObject({ end: "timeout", ms: walkMs });
  });

  it("doesn't accept a move that arrives after time ran out", () => {
    const s = play(walking(), [WALK_AT + walkMs, move([ready().room.candle])]);
    expect(as(s, "reveal").walk.end).toBe("timeout");
  });
});

describe("lifting the finger", () => {
  const LIFT_AT = WALK_AT + 100;
  const lifted = () => play(walking(), [LIFT_AT, up()]);
  const close = { x: start.x + LIFT_RADIUS - 1, y: start.y };
  const far = { x: start.x, y: start.y - LIFT_RADIUS - 1 };

  it("keeps the walk going", () => {
    expect(as(lifted(), "walking")).toMatchObject({ pointer: null, liftedAt: LIFT_AT });
  });

  it("resumes on a nearby touch up to the last moment, even with another pointer id", () => {
    const s = play(lifted(), [LIFT_AT + LIFT_GRACE_MS, down(close, 7)]);
    expect(as(s, "walking")).toMatchObject({ pointer: 7, liftedAt: null, startedAt: WALK_AT });
    expect(as(s, "walking").path).toEqual([start, close]);
  });

  it("ignores a touch too far away, and still allows a closer one", () => {
    const s = play(lifted(), [LIFT_AT + 100, down(far)]);
    expect(s).toEqual(lifted());
    expect(as(play(s, [LIFT_AT + 200, down(close)]), "walking").pointer).toBe(1);
  });

  it("ignores moves while lifted", () => {
    expect(play(lifted(), [LIFT_AT + 10, move([close])])).toEqual(lifted());
  });

  it("ends the walk when the grace period is over", () => {
    const s = as(play(lifted(), [LIFT_AT + LIFT_GRACE_MS + 1, tick]), "reveal");
    expect(s.walk.end).toBe("satDown");
  });

  it("doesn't let a late touch resume the walk or skip the reveal", () => {
    const s = play(lifted(), [LIFT_AT + LIFT_GRACE_MS + 1, down(close)]);
    expect(as(s, "reveal").walk.end).toBe("satDown");
  });

  it("doesn't extend walkMs", () => {
    const end = WALK_AT + walkMs;
    const s = play(walking(), [end - 100, up()], [end, tick]);
    expect(as(s, "reveal").walk.end).toBe("timeout");
  });

  it("reports sitting down if both limits pass before the next tick", () => {
    const end = WALK_AT + walkMs;
    const s = play(walking(), [end - LIFT_GRACE_MS - 50, up()], [end + 500, tick]);
    expect(as(s, "reveal").walk.end).toBe("satDown");
  });
});

describe("reveal", () => {
  const revealed = () => play(walking(), [WALK_AT + walkMs, tick]);
  const at = WALK_AT + walkMs;

  it("goes to the result when the replay ends", () => {
    const { endMs } = as(revealed(), "reveal").walk.replay;
    expect(play(revealed(), [at + endMs - 1, tick]).phase).toBe("reveal");
    expect(play(revealed(), [at + endMs, tick]).phase).toBe("result");
  });

  it("goes to the result on a skip, but not on finger events left over from the walk", () => {
    const s = play(revealed(), [at + 1, move([start])], [at + 2, up()]);
    expect(s.phase).toBe("reveal");
    expect(play(s, [at + SKIP_GUARD_MS, { type: "skip" }]).phase).toBe("result");
  });

  it("isn't skipped by a finger that comes back just too late", () => {
    const LIFT_AT = WALK_AT + 100;
    const late = LIFT_AT + LIFT_GRACE_MS + 50;
    const s = play(walking(), [LIFT_AT, up()], [late, tick], [late + 100, { type: "skip" }]);
    expect(s.phase).toBe("reveal");
  });

  it("remembers the lives from before the walk, so they can count down", () => {
    expect(as(revealed(), "reveal").walk.livesBefore).toBe(START_LIVES);
  });
});

describe("show me", () => {
  const showMe: GameEvent = { type: "showMe" };
  const at = WALK_AT + 3000;

  it("shows the solution after a bumpy walk", () => {
    const s = as(finish(walking(), [ready().room.candle]), "result");
    expect(s.showSolution).toBe(false);
    expect(as(update(s, showMe, at), "result").showSolution).toBe(true);
  });

  it("shows the solution after a failed walk without bumps", () => {
    const s = play(walking(), [WALK_AT + walkMs, tick], [WALK_AT + walkMs + SKIP_GUARD_MS, { type: "skip" }]);
    expect(as(s, "result").walk.bumps).toEqual([]);
    expect(as(update(s, showMe, 50000), "result").showSolution).toBe(true);
  });

  it("does nothing after a clean walk or outside the result", () => {
    const clean = finish(walking(), ready().room.solution);
    expect(update(clean, showMe, at)).toBe(clean);
    for (const s of [ready(), viewing(), dark(), walking()])
      expect(update(s, showMe, T0 + 1)).toBe(s);
  });
});

describe("result and scoring", () => {
  it("scores a clean walk and goes to the next level", () => {
    const s = as(finish(walking(), ready().room.solution), "result");
    expect(s.walk.bumps).toEqual([]);
    expect(s).toMatchObject({ lives: START_LIVES, score: 1 });
    const n = as(play(s, [50000, next]), "ready");
    expect(n).toMatchObject({ level: 2, lives: START_LIVES, score: 1 });
    expect(n.room).toEqual(generateRoom("test-next", 2));
  });

  it("takes one life per bump", () => {
    const { room } = ready();
    const hits = bumps([room.start, room.candle], room.items).length;
    expect(hits).toBeGreaterThan(0);
    const s = as(finish(walking(), [room.candle]), "result");
    expect(s.walk.bumps).toHaveLength(hits);
    expect(s.lives).toBe(Math.max(0, START_LIVES - hits));
  });

  it("takes one life for not reaching the candle and stays on the level with a new room", () => {
    const at = WALK_AT + walkMs;
    const s = as(play(walking(), [at, tick], [at + SKIP_GUARD_MS, { type: "skip" }]), "result");
    expect(s).toMatchObject({ lives: START_LIVES - 1, score: 0 });
    const n = as(play(s, [50000, next]), "ready");
    expect(n).toMatchObject({ level: 1, lives: START_LIVES - 1 });
    expect(n.room).toEqual(generateRoom("test-next", 1));
  });

  it("counts the room when its bumps take the last life, never goes below 0, then starts again", () => {
    // Zigzag across the whole room to hit more items than there are lives.
    const { room } = ready();
    const zigzag = room.items.map((i) => ({
      x: (i.col + i.w / 2) * CELL,
      y: (i.row + i.h / 2) * CELL,
    }));
    const s = as(finish(walking(), [...zigzag, room.candle]), "result");
    expect(s.walk.bumps.length).toBeGreaterThan(START_LIVES);
    expect(s).toMatchObject({ lives: 0, score: 1 });
    expect(play(s, [50000, next])).toEqual(newRun("test-next"));
  });
});

describe("app going to the background", () => {
  it.each([
    ["viewing", viewing, T0 + 10],
    ["dark", dark, DARK_AT + 10],
    ["walking", walking, WALK_AT + 10],
  ] as const)("cancels %s with a new room and no lives lost", (_, make, t) => {
    const s = as(play(make(), [t, hidden]), "ready");
    expect(s).toMatchObject({ level: 1, lives: START_LIVES, score: 0 });
    expect(s.room).toEqual(generateRoom("test-hidden", 1));
  });

  it("leaves the reveal and result alone", () => {
    const at = WALK_AT + walkMs;
    const reveal = play(walking(), [at, tick]);
    expect(update(reveal, hidden, at + 1)).toBe(reveal);
    const result = play(reveal, [at + SKIP_GUARD_MS, { type: "skip" }]);
    expect(update(result, hidden, at + SKIP_GUARD_MS + 1)).toBe(result);
  });
});

it("never changes the state it is given", () => {
  const s = walking();
  const before = structuredClone(s);
  play(s, [WALK_AT + 5, move([outsideBed])], [WALK_AT + 6, up()], [WALK_AT + 7, hidden]);
  expect(s).toEqual(before);
});
