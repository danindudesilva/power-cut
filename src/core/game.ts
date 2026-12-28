// Both modes as a pure state machine: (state, event, nowMs) -> state.
// Nothing here reads a clock or makes random numbers. Times and seeds come in with the call.
import {
  BED_PULSE_MS,
  DAILY_MAX_LEAVES,
  LIFT_GRACE_MS,
  LIFT_RADIUS,
  SKIP_GUARD_MS,
  START_LIVES,
} from "./config";
import { buildReplay, type Replay } from "./replay";
import {
  CELL,
  COLS,
  DAILY_LEVEL,
  ITEM_INSET,
  ROWS,
  bumps,
  difficulty,
  generateRoom,
  reachedCandle,
  type Point,
  type Room,
} from "./room";

export type Walk = {
  path: Point[];
  bumps: ReturnType<typeof bumps>;
  /** `left` is a daily attempt that failed because the player went away too often. */
  end: "candle" | "timeout" | "satDown" | "left";
  ms: number;
  /** The run's lives already include this walk. The reveal counts down from here. */
  livesBefore: number;
  replay: Replay;
};

type Run = {
  level: number;
  /** Lives and score belong to endless mode. A daily attempt leaves them alone. */
  lives: number;
  score: number;
  room: Room;
  daily: { day: number; leaves: number } | null;
};

export type State = Run &
  (
    | { phase: "ready" }
    | { phase: "viewing"; since: number }
    | { phase: "dark"; since: number; pulseAt: number | null }
    | {
        phase: "walking";
        darkSince: number;
        startedAt: number;
        path: Point[];
        /** The finger doing the walking, or null while it is lifted. */
        pointer: number | null;
        liftedAt: number | null;
      }
    | { phase: "reveal"; since: number; walk: Walk }
    | { phase: "result"; walk: Walk; showSolution: boolean }
  );
type Walking = Extract<State, { phase: "walking" }>;

/** Points are in world units. */
export type GameEvent =
  | { type: "tick" }
  | { type: "lightsOn" }
  | { type: "down"; id: number; at: Point }
  | { type: "move"; id: number; points: Point[] }
  | { type: "up"; id: number }
  /** The app went to the background. The seed is for the replacement room. */
  | { type: "hidden"; seed: string }
  /** A fresh tap during the reveal. */
  | { type: "skip" }
  /** Draws the solution on the result. */
  | { type: "showMe" }
  /** Leaves the result. The seed is for the next room. */
  | { type: "next"; seed: string };

export function newRun(seed: string): State {
  return ready({ level: 1, lives: START_LIVES, score: 0, daily: null }, seed);
}

export const dailyReady = (day: number, leaves: number): State =>
  ready(
    { level: DAILY_LEVEL, lives: START_LIVES, score: 0, daily: { day, leaves } },
    `daily-${day}`,
  );

export const dailyResult = (day: number, leaves: number, walk: Walk): State => ({
  ...dailyReady(day, leaves),
  phase: "result",
  walk,
  showSolution: false,
});

export function update(before: State, event: GameEvent, now: number): State {
  // Settle anything that ran out first, so a late event can't sneak past a time limit.
  const s = expire(before, now);

  switch (event.type) {
    case "tick":
      return s;
    case "lightsOn":
      return s.phase === "ready"
        ? { ...run(s), phase: "viewing", since: now }
        : s;
    case "down":
      if (s.phase === "dark") return touchInDark(s, event.id, event.at, now);
      if (s.phase === "walking") return touchAgain(s, event.id, event.at, now);
      return s;
    case "move":
      return s.phase === "walking" && s.pointer === event.id
        ? walkAlong(s, event.points, now)
        : s;
    case "up":
      return s.phase === "walking" && s.pointer === event.id
        ? { ...s, pointer: null, liftedAt: now }
        : s;
    case "hidden":
      return s.phase === "viewing" ||
        s.phase === "dark" ||
        s.phase === "walking"
        ? leave(s, event.seed)
        : s;
    case "skip":
      return s.phase === "reveal" && now >= s.since + SKIP_GUARD_MS ? toResult(s) : s;
    case "showMe":
      return s.phase === "result" && !s.showSolution && canShowSolution(s.walk)
        ? { ...s, showSolution: true }
        : s;
    case "next": {
      if (s.phase !== "result" || s.daily) return s;
      if (s.lives === 0) return newRun(event.seed);
      const level = s.walk.end === "candle" ? s.level + 1 : s.level;
      return ready({ ...s, level }, event.seed);
    }
  }
}

/** A clean walk needs no help. */
export const canShowSolution = (walk: Walk) =>
  walk.end !== "candle" || walk.bumps.length > 0;

const run = ({ level, lives, score, room, daily }: Run): Run => ({
  level,
  lives,
  score,
  room,
  daily,
});

function ready(
  { level, lives, score, daily }: Omit<Run, "room">,
  seed: string,
): State {
  return { level, lives, score, daily, room: generateRoom(seed, level), phase: "ready" };
}

/** Endless swaps the room. Daily keeps it, but only so many times. */
function leave(s: State, seed: string): State {
  if (!s.daily) return ready(s, seed);
  const { day } = s.daily;
  const leaves = s.daily.leaves + 1;
  return leaves < DAILY_MAX_LEAVES
    ? dailyReady(day, leaves)
    : dailyResult(day, leaves, leftWalk(s.room, s.lives));
}

const toResult = (s: Extract<State, { phase: "reveal" }>): State => ({
  ...run(s),
  phase: "result",
  walk: s.walk,
  showSolution: false,
});

function expire(s: State, now: number): State {
  if (s.phase === "viewing") {
    const end = s.since + difficulty(s.level).viewMs;
    return now >= end
      ? { ...run(s), phase: "dark", since: end, pulseAt: null }
      : s;
  }
  if (s.phase === "walking") {
    const { walkMs } = difficulty(s.level);
    const timeUp = s.startedAt + walkMs;
    const graceUp =
      s.liftedAt === null ? Infinity : s.liftedAt + LIFT_GRACE_MS;
    if (now > graceUp && graceUp < timeUp)
      return finish(s, "satDown", s.liftedAt! - s.startedAt, now);
    return now >= timeUp ? finish(s, "timeout", walkMs, now) : s;
  }
  if (s.phase === "reveal" && now >= s.since + s.walk.replay.endMs) return toResult(s);
  return s;
}

function touchInDark(
  s: Extract<State, { phase: "dark" }>,
  id: number,
  at: Point,
  now: number,
): State {
  const { bed } = s.room;
  const inBed =
    at.x >= bed.col * CELL &&
    at.x <= (bed.col + bed.w) * CELL &&
    at.y >= bed.row * CELL &&
    at.y <= (bed.row + bed.h) * CELL;
  if (inBed)
    return {
      ...run(s),
      phase: "walking",
      darkSince: s.since,
      startedAt: now,
      path: [clampToRoom(at)],
      pointer: id,
      liftedAt: null,
    };
  const pulsing = s.pulseAt !== null && now < s.pulseAt + BED_PULSE_MS;
  return pulsing ? s : { ...s, pulseAt: now };
}

function touchAgain(s: Walking, id: number, at: Point, now: number): State {
  if (s.pointer !== null) return s;
  const last = s.path[s.path.length - 1];
  const p = clampToRoom(at);
  if (Math.hypot(p.x - last.x, p.y - last.y) > LIFT_RADIUS) return s;
  return walkAlong({ ...s, pointer: id, liftedAt: null }, [p], now);
}

function walkAlong(s: Walking, points: Point[], now: number): State {
  const path = [...s.path];
  for (const point of points) {
    const p = clampToRoom(point);
    path.push(p);
    if (reachedCandle(p, s.room))
      return finish({ ...s, path }, "candle", now - s.startedAt, now);
  }
  return { ...s, path };
}

/** Stays ITEM_INSET off the walls: right at the edge, a finger would slip past all furniture. */
function clampToRoom(p: Point): Point {
  const clamp = (v: number, size: number) =>
    Math.min(Math.max(v, ITEM_INSET), size - ITEM_INSET);
  return { x: clamp(p.x, COLS * CELL), y: clamp(p.y, ROWS * CELL) };
}

function finish(s: Walking, end: Walk["end"], ms: number, now: number): State {
  const walk = buildWalk(s.room, s.path, end, ms, s.lives);
  const next = { ...run(s), phase: "reveal", since: now, walk } as const;
  if (s.daily) return next;
  const reached = end === "candle";
  return {
    ...next,
    lives: Math.max(0, s.lives - walk.bumps.length - (reached ? 0 : 1)),
    score: s.score + (reached ? 1 : 0),
  };
}

export function buildWalk(
  room: Room,
  path: Point[],
  end: Walk["end"],
  ms: number,
  livesBefore: number,
): Walk {
  const hits = bumps(path, room.items);
  return { path, bumps: hits, end, ms, livesBefore, replay: buildReplay(path, hits) };
}

export const leftWalk = (room: Room, livesBefore: number) =>
  buildWalk(room, [room.start], "left", 0, livesBefore);
