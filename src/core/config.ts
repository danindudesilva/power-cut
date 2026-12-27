/** Tuning numbers. Room and difficulty numbers live in room.ts. Distances are in world units. */
export const START_LIVES = 3;

/** How long the finger may be off the screen before the walk ends. */
export const LIFT_GRACE_MS = 700;
/** How close to the last point the finger must come back down. */
export const LIFT_RADIUS = 10;

export const FADE_OUT_MS = 150;
export const FADE_IN_MS = 200;
/** One pulse of the bed edge. A new pulse can't start until this one ends, so it never flickers. */
export const BED_PULSE_MS = 500;
/** How long the reveal stays up if the player doesn't tap. */
export const REVEAL_MS = 2500;
