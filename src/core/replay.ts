// Turns a recorded walk into a timeline for the reveal. Pure: times are milliseconds since it began.
import {
  BUMP_PAUSE_MS,
  BUMP_PAUSE_TOTAL_MS,
  HEADING_SPAN,
  REPLAY_HOLD_MS,
  REPLAY_LEAD_MS,
  REPLAY_MAX_MS,
  REPLAY_MIN_MS,
  REPLAY_MS_PER_UNIT,
} from "./config";
import { segmentEntry, type Item, type Point } from "./room";

export type ReplayBump = {
  item: Item;
  at: Point;
  /** How far along the path it happened. */
  distance: number;
  /** When the figure hits it, and how long it then stands still. */
  atMs: number;
  pauseMs: number;
  heading: number;
};
export type Replay = {
  path: Point[];
  /** Distance walked at each recorded point. */
  reach: number[];
  /** Units per millisecond while moving. */
  speed: number;
  bumps: ReplayBump[];
  arriveMs: number;
  endMs: number;
};
export type Frame = {
  at: Point;
  /** Radians, 0 pointing right and growing clockwise. */
  heading: number;
  distance: number;
  moving: boolean;
  /** How many recorded points and bumps the figure has got to. */
  passed: number;
  bumps: number;
};

const UP = -Math.PI / 2;

export function buildReplay(path: Point[], hits: { item: Item; at: Point }[]): Replay {
  const reach = [0];
  for (let i = 1; i < path.length; i++) reach.push(reach[i - 1] + gap(path[i - 1], path[i]));
  const length = reach[reach.length - 1];
  const moveMs = Math.min(Math.max(length * REPLAY_MS_PER_UNIT, REPLAY_MIN_MS), REPLAY_MAX_MS);
  const speed = length / moveMs;
  const pauseMs = Math.min(BUMP_PAUSE_MS, BUMP_PAUSE_TOTAL_MS / Math.max(hits.length, 1));

  const bumps = hits.map(({ item, at }, n): ReplayBump => {
    const distance = entryDistance(path, reach, item);
    return {
      item,
      at,
      distance,
      atMs: REPLAY_LEAD_MS + (speed > 0 ? distance / speed : 0) + n * pauseMs,
      pauseMs,
      heading: headingAt(path, reach, distance),
    };
  });
  const arriveMs = REPLAY_LEAD_MS + moveMs + hits.length * pauseMs;
  return { path, reach, speed, bumps, arriveMs, endMs: arriveMs + REPLAY_HOLD_MS };
}

export function replayAt(r: Replay, ms: number): Frame {
  const length = r.reach[r.reach.length - 1];
  let walkedMs = ms - REPLAY_LEAD_MS;
  let stopped = ms < REPLAY_LEAD_MS || ms >= r.arriveMs;
  let bumps = 0;
  for (const b of r.bumps) {
    if (ms < b.atMs) break;
    bumps++;
    const stood = Math.min(ms - b.atMs, b.pauseMs);
    walkedMs -= stood;
    if (stood < b.pauseMs) stopped = true;
  }
  const distance =
    ms >= r.arriveMs ? length : Math.min(Math.max(walkedMs * r.speed, 0), length);
  return {
    at: pointAt(r.path, r.reach, distance),
    heading: headingAt(r.path, r.reach, distance),
    distance,
    moving: !stopped,
    passed: lastPassed(r.reach, distance) + 1,
    bumps,
  };
}

const gap = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** Uses the same check as bumps(), so the figure stops exactly where the bump was counted. */
function entryDistance(path: Point[], reach: number[], item: Item): number {
  for (let i = 1; i < path.length; i++) {
    const t = segmentEntry(path[i - 1], path[i], item);
    if (t !== null) return reach[i - 1] + (reach[i] - reach[i - 1]) * t;
  }
  return 0;
}

/** Index of the last recorded point at or before this distance. */
function lastPassed(reach: number[], distance: number): number {
  let lo = 0;
  let hi = reach.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (reach[mid] <= distance) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function pointAt(path: Point[], reach: number[], distance: number): Point {
  const i = lastPassed(reach, distance);
  if (i === path.length - 1) return path[i];
  const t = (distance - reach[i]) / (reach[i + 1] - reach[i]);
  const a = path[i];
  const b = path[i + 1];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function headingAt(path: Point[], reach: number[], distance: number): number {
  const length = reach[reach.length - 1];
  const a = pointAt(path, reach, Math.max(distance - HEADING_SPAN / 2, 0));
  const b = pointAt(path, reach, Math.min(distance + HEADING_SPAN / 2, length));
  return gap(a, b) < 0.001 ? UP : Math.atan2(b.y - a.y, b.x - a.x);
}
