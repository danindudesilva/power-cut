import { ALMOST_DISTANCE, BARELY_DISTANCE, FAST_WALK_MS, MANY_BUMPS, SLOW_WALK_MS } from "./config";
import type { Walk } from "./game";
import type { Kind, Point } from "./room";

export type CleanWalk = "clean" | "cleanFast" | "cleanSlow";
export type LineAbout =
  | Kind
  | CleanWalk
  /** Reached the candle in a hurry, with a bump or two. */
  | "rushed"
  /** Reached the candle, but hit a lot on the way. */
  | "many"
  /** Failed close to the candle. */
  | "almost"
  /** Sat down close to the bed. */
  | "barely"
  | Exclude<Walk["end"], "candle">;

/**
 * Chooses what the result line is about, from how the walk ended, how long it took, what it hit and
 * how far it got. `pick` is any whole number; the caller wraps it to the number of lines it has.
 * The same walk always gets the same answer.
 */
export function pickLine(
  walk: Pick<Walk, "end" | "bumps" | "ms" | "path">,
  candle: Point,
): { about: LineAbout; pick: number } {
  const { end, bumps, ms, path } = walk;
  const pick = Math.floor(ms) + bumps.length + path.length;
  if (end !== "candle") return { about: failure(end, path, candle), pick };
  const fast = ms < FAST_WALK_MS;
  if (bumps.length === 0)
    return { about: fast ? "cleanFast" : ms >= SLOW_WALK_MS ? "cleanSlow" : "clean", pick };
  if (bumps.length >= MANY_BUMPS) return { about: "many", pick };
  // Half of the quick walks still get a line about the item, because those are the best ones.
  const turn = fast ? Math.floor(pick / 2) : pick;
  if (fast && pick % 2 === 0) return { about: "rushed", pick: turn };
  const hit = bumps[turn % bumps.length];
  return { about: hit.item.kind, pick: Math.floor(turn / bumps.length) };
}

function failure(end: Exclude<Walk["end"], "candle">, path: Point[], candle: Point): LineAbout {
  if (end === "left") return end;
  const last = path[path.length - 1];
  const from = (p: Point) => Math.hypot(last.x - p.x, last.y - p.y);
  if (from(candle) < ALMOST_DISTANCE) return "almost";
  return end === "satDown" && from(path[0]) < BARELY_DISTANCE ? "barely" : end;
}

/**
 * Picks one of `count` lines that hasn't been shown yet. When all of them have been, it starts over
 * without repeating the last one. `used` lists the lines shown so far; pass the new list next time.
 */
export function pickFresh(used: number[], count: number, pick: number) {
  const all = Array.from({ length: count }, (_, i) => i);
  let from = all.filter((i) => !used.includes(i));
  let before = used;
  if (from.length === 0) {
    const last = used[used.length - 1];
    from = count > 1 ? all.filter((i) => i !== last) : all;
    before = [];
  }
  const index = from[pick % from.length];
  return { index, used: [...before, index] };
}
