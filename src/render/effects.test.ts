import { describe, expect, it } from "vitest";
import { SHAKE_MS, SHAKE_SIZE, WOBBLE_MS } from "../core/config";
import { fadeAt, popAt, shakeAt, wobbleAt } from "./effects";

const times = Array.from({ length: 120 }, (_, i) => i * 10 - 50);

describe("full motion", () => {
  it("shakes and wobbles a little, then stops", () => {
    expect(times.some((t) => shakeAt(t, false).x !== 0)).toBe(true);
    expect(times.some((t) => wobbleAt(t, 9, false) !== 0)).toBe(true);
    for (const t of times) expect(Math.abs(shakeAt(t, false).x)).toBeLessThanOrEqual(SHAKE_SIZE);
    expect(shakeAt(SHAKE_MS, false)).toEqual({ x: 0, y: 0 });
    expect(wobbleAt(WOBBLE_MS, 9, false)).toBe(0);
    expect(times.every((t) => fadeAt(t, false) === 0)).toBe(true);
  });

  it("pops the mark to its full size", () => {
    expect(popAt(-1, false).scale).toBe(0);
    expect(popAt(5000, false)).toEqual({ scale: 1, alpha: 1 });
  });
});

describe("reduced motion", () => {
  it("never shakes, wobbles or changes the size of anything", () => {
    for (const t of times) {
      expect(shakeAt(t, true)).toEqual({ x: 0, y: 0 });
      expect(wobbleAt(t, 9, true)).toBe(0);
      if (t >= 0) expect(popAt(t, true).scale).toBe(1);
    }
  });

  it("fades over the item once instead", () => {
    const fades = times.map((t) => fadeAt(t, true));
    const peak = fades.indexOf(Math.max(...fades));
    expect(fades[peak]).toBeGreaterThan(0.5);
    for (let i = 1; i < fades.length; i++)
      if (i <= peak) expect(fades[i]).toBeGreaterThanOrEqual(fades[i - 1]);
      else expect(fades[i]).toBeLessThanOrEqual(fades[i - 1]);
  });
});
