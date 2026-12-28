// Counts kept on the device for the test with real players. Nothing is sent anywhere.
import { RUN_LEVELS_KEPT, SESSION_GAP_MS, START_LIVES } from "./config";
import type { State } from "./game";

export type Stats = {
  sessions: number;
  /** Clock time of the last sign of life, for telling sessions apart. */
  lastSeen: number;
  /** Distinct days with at least one finished room. `lastDay` is null before the first. */
  days: number;
  lastDay: number | null;
  rooms: number;
  firstSessionRooms: number;
  /** Endless runs with at least one finished room, and the level each one reached. */
  runs: number;
  levels: number[];
  shares: number;
};

export const emptyStats = (): Stats => ({
  sessions: 0,
  lastSeen: 0,
  days: 0,
  lastDay: null,
  rooms: 0,
  firstSessionRooms: 0,
  runs: 0,
  levels: [],
  shares: 0,
});

/** Call when the player arrives, comes back or finishes a room. */
export function visit(stats: Stats, nowMs: number): Stats {
  const isNew = stats.sessions === 0 || nowMs - stats.lastSeen >= SESSION_GAP_MS;
  return { ...stats, sessions: stats.sessions + (isNew ? 1 : 0), lastSeen: nowMs };
}

/** Counts a room when its walk has just ended. Returns the same object otherwise. */
export function countWalk(stats: Stats, before: State, after: State, day: number, nowMs: number): Stats {
  if (!("walk" in after) || "walk" in before) return stats;
  const s = visit(stats, nowMs);
  const counted = {
    ...s,
    days: s.days + (s.lastDay === day ? 0 : 1),
    lastDay: day,
    rooms: s.rooms + 1,
    firstSessionRooms: s.firstSessionRooms + (s.sessions === 1 ? 1 : 0),
  };
  if (after.daily) return counted;
  // Every first walk costs a life or scores, so only a run's first room starts from this.
  const isFirst = before.lives === START_LIVES && before.score === 0;
  if (isFirst || s.levels.length === 0)
    return { ...counted, runs: s.runs + 1, levels: [...s.levels, after.level].slice(-RUN_LEVELS_KEPT) };
  return { ...counted, levels: [...s.levels.slice(0, -1), after.level] };
}

export const countShare = (stats: Stats): Stats => ({ ...stats, shares: stats.shares + 1 });
