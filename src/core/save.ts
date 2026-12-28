// The one saved object. Text in, checked data out: anything broken means starting fresh.
import type { Walk } from "./game";

export const SAVE_VERSION = 1;

/** Enough to rebuild the whole result, because the room follows from the day. */
export type SavedWalk = Pick<Walk, "path" | "end" | "ms">;
export type DailyRecord = {
  day: number;
  /** How often the player left during the attempt. */
  leaves: number;
  /** The lights went on and the attempt hasn't ended or been cancelled yet. */
  lit: boolean;
  walk: SavedWalk | null;
};
export type Save = {
  version: typeof SAVE_VERSION;
  settings: { muted: boolean };
  best: number;
  /** `day` is the last day that counted, won or lost. */
  streak: { count: number; day: number };
  daily: DailyRecord | null;
};

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  settings: { muted: false },
  best: 0,
  streak: { count: 0, day: 0 },
  daily: null,
});

export function parseSave(text: string | null): Save {
  try {
    const data: unknown = JSON.parse(text ?? "");
    if (!isObject(data) || data.version !== SAVE_VERSION) return emptySave();
    // Parts an older build didn't know about are missing, not broken.
    const save = { ...emptySave(), ...data };
    return isSave(save) ? save : emptySave();
  } catch {
    return emptySave();
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
const ENDS: Record<Walk["end"], true> = { candle: true, timeout: true, satDown: true, left: true };

function isSave(v: Record<string, unknown>): v is Save {
  const { settings, best, streak, daily } = v;
  return (
    isObject(settings) &&
    typeof settings.muted === "boolean" &&
    isCount(best) &&
    isObject(streak) &&
    isCount(streak.count) &&
    isCount(streak.day) &&
    (daily === null ||
      (isObject(daily) &&
        isCount(daily.day) &&
        isCount(daily.leaves) &&
        typeof daily.lit === "boolean" &&
        (daily.walk === null || isWalk(daily.walk))))
  );
}

const isWalk = (v: unknown) =>
  isObject(v) &&
  Array.isArray(v.path) &&
  v.path.length > 0 &&
  v.path.every((p) => isObject(p) && Number.isFinite(p.x) && Number.isFinite(p.y)) &&
  typeof v.end === "string" &&
  Object.hasOwn(ENDS, v.end) &&
  Number.isFinite(v.ms);
