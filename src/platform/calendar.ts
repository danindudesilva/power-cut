import { LAUNCH_DATE } from "../core/config";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Which daily room belongs to this moment on the player's own calendar. Launch day is 1. */
export function dayNumber(now: Date): number {
  // Date.UTC only does the counting here: UTC days are always 24 hours, local days are not.
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const launch = Date.UTC(LAUNCH_DATE.year, LAUNCH_DATE.month - 1, LAUNCH_DATE.day);
  return (today - launch) / DAY_MS + 1;
}

export function msToMidnight(now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return midnight.getTime() - now.getTime();
}

/** Development builds accept ?today=2027-01-05T23:59:50 to try out other days. */
let offset = 0;
if (import.meta.env.DEV && typeof location !== "undefined") {
  const fake = Date.parse(new URLSearchParams(location.search).get("today") ?? "");
  if (!Number.isNaN(fake)) offset = fake - Date.now();
}
export const wallClock = () => new Date(Date.now() + offset);
