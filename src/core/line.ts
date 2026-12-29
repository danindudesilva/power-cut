import type { Walk } from "./game";
import type { Kind } from "./room";

export type LineAbout = Kind | "clean" | Exclude<Walk["end"], "candle">;

/**
 * Chooses what the result line is about. `pick` is any whole number; the caller wraps it to the
 * number of lines it has. The same walk always gets the same line.
 */
export function pickLine(walk: Pick<Walk, "end" | "bumps" | "ms" | "path">): {
  about: LineAbout;
  pick: number;
} {
  const n = Math.floor(walk.ms) + walk.bumps.length + walk.path.length;
  if (walk.end !== "candle") return { about: walk.end, pick: n };
  if (walk.bumps.length === 0) return { about: "clean", pick: n };
  const hit = walk.bumps[n % walk.bumps.length];
  return { about: hit.item.kind, pick: Math.floor(n / walk.bumps.length) };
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
