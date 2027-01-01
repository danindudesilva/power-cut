import { describe, expect, it } from "vitest";
import { beatBest, currentStreak, dailyDone, endsWithBest, openDaily, record } from "./daily";
import { buildWalk, dailyReady, newRun, update, type GameEvent, type State } from "./game";
import { DAILY_LEVEL, difficulty, generateRoom } from "./room";
import { emptySave, parseSave, type Save } from "./save";

const { viewMs, walkMs } = difficulty(DAILY_LEVEL);
const hidden: GameEvent = { type: "hidden", seed: "unused" };
type Session = { state: State; save: Save };

/** What the app does: every step is recorded as it happens. */
const step = ({ state, save }: Session, event: GameEvent, t: number): Session => {
  const after = update(state, event, t);
  return { state: after, save: record(save, state, after) };
};
/** Closing the page loses everything except the saved text. */
const reload = ({ save }: Session, day: number) => openDaily(parseSave(JSON.stringify(save)), day);

const lightsOn = (s: Session) => step(s, { type: "lightsOn" }, 0);
const walk = (s: Session) => {
  const inDark = step(lightsOn(s), { type: "tick" }, viewMs);
  return step(inDark, { type: "down", id: 1, at: inDark.state.room.start }, viewMs);
};
const win = (s: Session) =>
  step(walk(s), { type: "move", id: 1, points: s.state.room.solution }, viewMs + 3000);
const lose = (s: Session) => step(walk(s), { type: "tick" }, viewMs + walkMs);
const open = (day: number, save: Save = emptySave()) => openDaily(save, day);

describe("the daily room", () => {
  it("is the same for everyone on a day and starts at ready", () => {
    const { state, save } = open(12);
    expect(state).toMatchObject({ phase: "ready", daily: { day: 12, leaves: 0 } });
    expect(state.room).toEqual(generateRoom("daily-12", DAILY_LEVEL));
    expect(save).toEqual(emptySave());
  });

  it("doesn't change the lives, score or best score", () => {
    const { state, save } = lose(open(12));
    expect(state).toMatchObject({ lives: open(12).state.lives, score: 0 });
    expect(save.best).toBe(0);
  });

  it("has no next room", () => {
    const done = step(win(open(12)), { type: "skip" }, viewMs + 4000);
    expect(done.state.phase).toBe("result");
    expect(update(done.state, { type: "next", seed: "x" }, 99999)).toBe(done.state);
  });
});

describe("one attempt a day", () => {
  it.each([
    ["win", win],
    ["loss", lose],
  ])("shows the same result again after a reload: %s", (_, finish) => {
    const played = finish(open(5));
    expect(played.state.phase).toBe("reveal");
    expect(dailyDone(played.save, 5)).toBe(true);
    const again = reload(played, 5);
    if (again.state.phase !== "result" || played.state.phase !== "reveal") throw new Error("phase");
    expect(again.state.walk).toEqual(played.state.walk);
    expect(again.state.room).toEqual(played.state.room);
    expect(again.save).toEqual(played.save);
  });

  it("opens a new room the next day", () => {
    const next = reload(win(open(5)), 6);
    expect(next.state).toMatchObject({ phase: "ready", daily: { day: 6, leaves: 0 } });
  });

  it("stays done when the player flies west into yesterday", () => {
    const { save } = win(open(5));
    expect(dailyDone(save, 4)).toBe(true);
    expect(openDaily(save, 4).state).toMatchObject({ phase: "result", daily: { day: 5 } });
  });

  it("isn't locked for years by a clock that was once wrong", () => {
    expect(dailyDone(win(open(900)).save, 5)).toBe(false);
  });

  it("keeps the day it was started on when it ends after midnight", () => {
    const { save } = win(open(5));
    expect(save.daily?.day).toBe(5);
    expect(dailyDone(save, 6)).toBe(false);
  });
});

describe("leaving during the attempt", () => {
  const stages: [string, (s: Session) => Session][] = [
    ["viewing", lightsOn],
    ["dark", (s) => step(lightsOn(s), { type: "tick" }, viewMs)],
    ["walking", walk],
  ];
  const leave = (s: Session) => step(s, hidden, viewMs + 1);

  it.each(stages)("in %s, resumes once with the same room, then fails", (_, go) => {
    const once = leave(go(open(7)));
    expect(once.state).toMatchObject({ phase: "ready", daily: { day: 7, leaves: 1 } });
    expect(once.state.room).toEqual(open(7).state.room);
    const twice = leave(go(once));
    expect(twice.state).toMatchObject({ phase: "result", walk: { end: "left", bumps: [] } });
    expect(dailyDone(twice.save, 7)).toBe(true);
  });

  it.each(stages)("in %s, a reload counts the same even with no warning", (_, go) => {
    const once = reload(go(open(7)), 7);
    expect(once.state).toMatchObject({ phase: "ready", daily: { leaves: 1 } });
    const twice = reload(go(once), 7);
    expect(twice.state).toMatchObject({ phase: "result", walk: { end: "left" } });
    expect(dailyDone(twice.save, 7)).toBe(true);
  });

  it("counts once when the page says it is hidden and then reloads", () => {
    const once = reload(leave(lightsOn(open(7))), 7);
    expect(once.state).toMatchObject({ phase: "ready", daily: { leaves: 1 } });
  });

  it("doesn't count while waiting at ready, however often the page reloads", () => {
    let s = reload(lightsOn(open(7)), 7);
    for (let i = 0; i < 5; i++) s = reload(step(s, hidden, 1), 7);
    expect(s.state).toMatchObject({ phase: "ready", daily: { leaves: 1 } });
  });

  it("can still be won after one interruption", () => {
    const s = win(leave(walk(open(7))));
    expect(s.state).toMatchObject({ phase: "reveal", walk: { end: "candle" } });
    expect(s.save.streak).toEqual({ count: 1, day: 7 });
  });
});

describe("streak", () => {
  it("grows on consecutive days and ignores bumps", () => {
    let s = win(open(1));
    s = win(reload(s, 2));
    const bumpy = walk(reload(s, 3));
    s = step(bumpy, { type: "move", id: 1, points: [bumpy.state.room.candle] }, viewMs + 900);
    if (s.state.phase !== "reveal") throw new Error("phase");
    expect(s.state.walk.bumps.length).toBeGreaterThan(0);
    expect(currentStreak(s.save, 3)).toBe(3);
  });

  it("still shows the next day before playing, but not after a missed day", () => {
    const { save } = win(reload(win(open(1)), 2));
    expect(currentStreak(save, 3)).toBe(2);
    expect(currentStreak(save, 4)).toBe(0);
  });

  it("starts again after a missed day", () => {
    expect(currentStreak(win(reload(win(open(1)), 3)).save, 3)).toBe(1);
  });

  it("breaks on a failed walk and starts again the day after", () => {
    const failed = lose(reload(win(open(1)), 2));
    expect(currentStreak(failed.save, 2)).toBe(0);
    expect(currentStreak(win(reload(failed, 3)).save, 3)).toBe(1);
  });

  it("breaks when the attempt fails by leaving twice", () => {
    const left = reload(lightsOn(reload(lightsOn(reload(win(open(1)), 2)), 2)), 2);
    expect(currentStreak(left.save, 2)).toBe(0);
  });

  it("doesn't count the same day twice", () => {
    const s = win(open(1));
    const later = step(s, { type: "skip" }, viewMs + 4000);
    expect(later.save).toBe(s.save);
    expect(currentStreak(reload(later, 1).save, 1)).toBe(1);
  });
});

describe("best score", () => {
  it("keeps the highest endless score", () => {
    const state = newRun("best-1");
    const play = (save: Save) => {
      const at = difficulty(1).viewMs;
      const go = (s: Session, event: GameEvent) => step(s, event, at);
      const lit = step({ state, save }, { type: "lightsOn" }, 0);
      const walking = go(go(lit, { type: "tick" }), { type: "down", id: 1, at: state.room.start });
      return go(walking, { type: "move", id: 1, points: state.room.solution });
    };
    const s = play(emptySave());
    expect(s.save.best).toBe(1);
    expect(play({ ...emptySave(), best: 9 }).save.best).toBe(9);
    expect(s.save.streak.count).toBe(0);
    expect(s.save.daily).toBeNull();
  });
});

describe("beating the best score", () => {
  /** Finishes rooms one by one, as a run does, and says whether the best was beaten by the end. */
  const finish = (rooms: number, best: number, beaten = false) => {
    let save = { ...emptySave(), best };
    for (let score = 0; score <= rooms; score++) {
      const next = { ...save, best: Math.max(save.best, score) };
      beaten = beatBest(beaten, save, next, { ...newRun("b"), score });
      save = next;
    }
    return beaten;
  };

  it("counts only a higher score, not an equal one", () => {
    expect(finish(4, 5)).toBe(false);
    expect(finish(5, 5)).toBe(false);
    expect(finish(6, 5)).toBe(true);
    expect(finish(8, 5)).toBe(true);
  });

  it("counts a first score, but not a run without a finished room", () => {
    expect(finish(1, 0)).toBe(true);
    expect(finish(0, 0)).toBe(false);
  });

  it("is celebrated only when the run is over and nothing has beaten it since", () => {
    const save = { ...emptySave(), best: 6 };
    const { room } = newRun("b");
    const walk = buildWalk(room, [room.start, room.candle], "candle", 3000, 1);
    const over: State = { ...newRun("b"), phase: "result", walk, lives: 0, score: 6 };
    expect(endsWithBest(over, true, save)).toBe(true);
    expect(endsWithBest(over, false, save)).toBe(false);
    expect(endsWithBest({ ...over, lives: 1 }, true, save)).toBe(false);
    expect(endsWithBest({ ...over, phase: "reveal", since: 0 }, true, save)).toBe(false);
    // Another tab did better.
    expect(endsWithBest(over, true, { ...save, best: 7 })).toBe(false);
    expect(endsWithBest({ ...over, daily: { day: 5, leaves: 0 } }, true, save)).toBe(false);
  });

  it("is forgotten when the next run starts, and kept during the daily room", () => {
    expect(finish(3, 6, true)).toBe(false);
    const save = emptySave();
    expect(beatBest(true, save, save, dailyReady(5, 0))).toBe(true);
  });
});
