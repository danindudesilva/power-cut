// Bump effects as pure functions of the milliseconds since the bump.
import {
  MARK_POP_MS,
  REDUCED_FADE_MS,
  SHAKES_PER_SECOND,
  SHAKE_MS,
  SHAKE_SIZE,
  WOBBLES_PER_SECOND,
  WOBBLE_MS,
  WOBBLE_SIZE,
} from "../core/config";

const running = (ms: number, length: number) => ms >= 0 && ms < length;
const wave = (ms: number, perSecond: number) => Math.sin((ms / 1000) * perSecond * Math.PI * 2);

/** How far to push the whole picture. */
export function shakeAt(ms: number, reduced: boolean): { x: number; y: number } {
  if (reduced || !running(ms, SHAKE_MS)) return { x: 0, y: 0 };
  const size = SHAKE_SIZE * (1 - ms / SHAKE_MS) ** 2;
  return {
    x: size * wave(ms, SHAKES_PER_SECOND),
    y: size * 0.6 * wave(ms, SHAKES_PER_SECOND * 0.7),
  };
}

/** How far the item swings, in radians. `reach` is the distance from its middle to its far edge. */
export function wobbleAt(ms: number, reach: number, reduced: boolean): number {
  if (reduced || !running(ms, WOBBLE_MS)) return 0;
  return (WOBBLE_SIZE / reach) * (1 - ms / WOBBLE_MS) ** 2 * wave(ms, WOBBLES_PER_SECOND);
}

/** One soft fade in and out over the item, used instead of the wobble. */
export function fadeAt(ms: number, reduced: boolean): number {
  if (!reduced || !running(ms, REDUCED_FADE_MS)) return 0;
  return 0.6 * Math.sin((ms / REDUCED_FADE_MS) * Math.PI);
}

/** The bump mark pops in a little too big, or just fades in. */
export function popAt(ms: number, reduced: boolean): { scale: number; alpha: number } {
  if (ms < 0) return { scale: 0, alpha: 0 };
  const t = Math.min(ms / MARK_POP_MS, 1);
  if (reduced) return { scale: 1, alpha: t };
  const back = t - 1;
  return { scale: 1 + 2.7 * back ** 3 + 1.7 * back ** 2, alpha: 1 };
}
