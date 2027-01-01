// The rules around the daily room: one attempt a day, leaving, streaks, and what gets saved.
import { DAILY_MAX_LEAVES } from "./config";
import { buildWalk, dailyReady, dailyResult, leftWalk, type State, type Walk } from "./game";
import type { DailyRecord, Save } from "./save";

/**
 * True when today's attempt is used up. Flying west can make it yesterday again, so a result from
 * one day ahead still counts. Anything further ahead came from a wrong clock.
 */
export const dailyDone = (save: Save, today: number) =>
  save.daily !== null &&
  save.daily.walk !== null &&
  (save.daily.day === today || save.daily.day === today + 1);

/** An attempt that was started and then interrupted, but can still be finished. */
export const dailyPending = (save: Save, today: number) =>
  save.daily?.day === today && save.daily.walk === null;

export function openDaily(save: Save, today: number): { state: State; save: Save } {
  const old = save.daily;
  if (old?.walk && dailyDone(save, today)) {
    const { room, lives } = dailyReady(old.day, 0);
    const { path, end, ms } = old.walk;
    const walk = buildWalk(room, path, end, ms, lives);
    return { state: dailyResult(old.day, old.leaves, walk), save };
  }
  if (!old || !dailyPending(save, today)) return { state: dailyReady(today, 0), save };

  // Still marked as lit: the page went away without a word.
  const leaves = old.leaves + (old.lit ? 1 : 0);
  if (leaves >= DAILY_MAX_LEAVES) {
    const { room, lives } = dailyReady(today, 0);
    const walk = leftWalk(room, lives);
    return { state: dailyResult(today, leaves, walk), save: finishDaily(save, today, leaves, walk) };
  }
  return {
    state: dailyReady(today, leaves),
    save: { ...save, daily: { day: today, leaves, lit: false, walk: null } },
  };
}

/** What to save after a step from one state to the next. Returns the same object if nothing changed. */
export function record(save: Save, before: State, after: State): Save {
  if (before === after) return save;
  const walk = "walk" in after && !("walk" in before) ? after.walk : null;
  if (!after.daily)
    return walk && after.score > save.best ? { ...save, best: after.score } : save;

  const { day, leaves } = after.daily;
  if (walk) return finishDaily(save, day, leaves, walk);
  const lit = after.phase !== "ready";
  const old = save.daily;
  if ("walk" in after || (old?.day === day && old.leaves === leaves && old.lit === lit)) return save;
  return { ...save, daily: { day, leaves, lit, walk: null } };
}

/**
 * Whether this endless run has beaten the best score from before it. The saved best goes up during
 * the run, so afterwards the two numbers alone can't tell a new best from an equal one.
 */
export function beatBest(beaten: boolean, before: Save, after: Save, state: State): boolean {
  if (state.daily) return beaten;
  return state.score > 0 && (beaten || after.best > before.best);
}

/** True on the last screen of a run that beat the best score. Another tab may have beaten it since. */
export const endsWithBest = (s: State, beaten: boolean, save: Save) =>
  beaten && s.phase === "result" && !s.daily && s.lives === 0 && s.score >= save.best;

function finishDaily(save: Save, day: number, leaves: number, walk: Walk): Save {
  const { path, end, ms } = walk;
  const daily: DailyRecord = { day, leaves, lit: false, walk: { path, end, ms } };
  const { streak } = save;
  const before = streak.day === day - 1 ? streak.count : 0;
  return { ...save, daily, streak: { day, count: end === "candle" ? before + 1 : 0 } };
}

/** Yesterday's streak still stands until today is over. */
export const currentStreak = ({ streak }: Save, today: number) =>
  streak.day >= today - 1 ? streak.count : 0;
