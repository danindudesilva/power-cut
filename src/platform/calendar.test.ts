import { afterEach, describe, expect, it } from "vitest";
import { dayNumber, msToMidnight } from "./calendar";

const HOUR = 3600_000;
const realZone = process.env.TZ;
afterEach(() => {
  process.env.TZ = realZone;
});
/** Runs in a time zone. Dates made inside are local to it. */
function inZone(zone: string, test: () => void) {
  process.env.TZ = zone;
  test();
}
const zones = ["Asia/Colombo", "America/New_York", "Pacific/Kiritimati", "Pacific/Pago_Pago", "Europe/London"];

describe("dayNumber", () => {
  it.each(zones)("changes exactly at local midnight in %s", (zone) =>
    inZone(zone, () => {
      expect(dayNumber(new Date(2026, 11, 31, 23, 59, 59, 999))).toBe(0);
      expect(dayNumber(new Date(2027, 0, 1, 0, 0, 0, 0))).toBe(1);
      expect(dayNumber(new Date(2027, 0, 1, 23, 59, 59, 999))).toBe(1);
      expect(dayNumber(new Date(2027, 0, 2))).toBe(2);
    }),
  );

  it("carries on over month ends, leap days and years", () => {
    expect(dayNumber(new Date(2027, 0, 31, 12))).toBe(31);
    expect(dayNumber(new Date(2027, 1, 1, 12))).toBe(32);
    expect(dayNumber(new Date(2027, 1, 28, 12))).toBe(59);
    expect(dayNumber(new Date(2027, 2, 1, 12))).toBe(60);
    expect(dayNumber(new Date(2028, 0, 1, 12))).toBe(366);
    expect(dayNumber(new Date(2028, 1, 29, 12))).toBe(425);
    expect(dayNumber(new Date(2028, 2, 1, 12))).toBe(426);
  });

  it("goes up by one a day through both daylight saving changes", () =>
    inZone("America/New_York", () => {
      // 14 March 2027 has 23 hours and 7 November 2027 has 25.
      expect(+new Date(2027, 2, 15) - +new Date(2027, 2, 14)).toBe(23 * HOUR);
      expect(+new Date(2027, 10, 8) - +new Date(2027, 10, 7)).toBe(25 * HOUR);
      for (const [month, day] of [[2, 13], [2, 14], [2, 15], [10, 6], [10, 7], [10, 8]]) {
        const today = dayNumber(new Date(2027, month, day, 0, 0));
        expect(dayNumber(new Date(2027, month, day, 23, 59))).toBe(today);
        expect(dayNumber(new Date(2027, month, day + 1, 0, 0))).toBe(today + 1);
      }
    }));
});

describe("msToMidnight", () => {
  it("counts to local midnight, also on days that are not 24 hours long", () =>
    inZone("America/New_York", () => {
      expect(msToMidnight(new Date(2027, 0, 5, 23, 59, 59))).toBe(1000);
      expect(msToMidnight(new Date(2027, 0, 5))).toBe(24 * HOUR);
      expect(msToMidnight(new Date(2027, 2, 14))).toBe(23 * HOUR);
      expect(msToMidnight(new Date(2027, 10, 7))).toBe(25 * HOUR);
      expect(msToMidnight(new Date(2027, 0, 31, 23))).toBe(HOUR);
    }));
});
