// Decides which sounds belong between two frames. Playing them is src/platform's job.
import type { State } from "./game";
import type { Item } from "./room";

export type Cue =
  | { type: "switch" }
  | { type: "powerOut" }
  | { type: "thud"; item: Item }
  | { type: "chime" }
  | { type: "newBest" };

/** `best` is true while the end of a run with a new best score is on the screen. */
export function cues(
  before: State,
  after: State,
  beforeMs: number,
  afterMs: number,
  best = false,
): Cue[] {
  if (best && before.phase !== "result") return [{ type: "newBest" }];
  if (before.phase === "ready" && after.phase === "viewing") return [{ type: "switch" }];
  if (before.phase === "viewing" && (after.phase === "dark" || after.phase === "walking"))
    return [{ type: "powerOut" }];
  if (after.phase !== "reveal") return [];

  const out: Cue[] = [];
  const isNew = before.phase !== "reveal";
  if (isNew) out.push({ type: "switch" });
  const from = isNew ? -1 : beforeMs - after.since;
  const to = afterMs - after.since;
  const crossed = (ms: number) => from < ms && ms <= to;
  const { replay, end } = after.walk;
  for (const b of replay.bumps) if (crossed(b.atMs)) out.push({ type: "thud", item: b.item });
  if (end === "candle" && crossed(replay.arriveMs)) out.push({ type: "chime" });
  return out;
}
