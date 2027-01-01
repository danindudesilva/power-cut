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
/**
 * The reveal. The figure spends REPLAY_MIN_MS to REPLAY_MAX_MS moving, depending on how far it
 * goes. The stops at bumps are added on top.
 */
export const REPLAY_LEAD_MS = 350;
export const REPLAY_MS_PER_UNIT = 12;
export const REPLAY_MIN_MS = 1500;
export const REPLAY_MAX_MS = 2500;
export const BUMP_PAUSE_MS = 450;
/** With many bumps the stops get shorter, so that together they never last longer than this. */
export const BUMP_PAUSE_TOTAL_MS = 2700;
/** A beat at the end, before the funny line. */
export const REPLAY_HOLD_MS = 650;
/** The figure faces the way the path goes over this distance, so a shaky finger doesn't make it spin. */
export const HEADING_SPAN = 4;

/** How a bump looks. Distances are in world units. */
export const SHAKE_MS = 320;
export const SHAKE_SIZE = 1.3;
export const SHAKES_PER_SECOND = 9;
export const WOBBLE_MS = 650;
/** How far the edge of an item swings. */
export const WOBBLE_SIZE = 2.2;
export const WOBBLES_PER_SECOND = 5;
export const MARK_POP_MS = 220;
/** Replaces the wobble when the player prefers reduced motion. */
export const REDUCED_FADE_MS = 700;
/** The candle flares and sparks when the figure arrives. */
export const ARRIVE_MS = 600;

/** Confetti for a new best score. It fades out over the last part. */
export const CONFETTI_MS = 2600;
export const CONFETTI_FADE_MS = 600;
export const CONFETTI_PIECES = 90;

/** More pixels than this cost frames on cheap phones and are hard to see. */
export const MAX_PIXEL_RATIO = 2;

/** Day 1 of the daily room, as a local calendar date. Changing it after launch renumbers every room. */
export const LAUNCH_DATE = { year: 2027, month: 1, day: 1 };
/** Leaving this many times during one daily attempt fails it. */
export const DAILY_MAX_LEAVES = 2;
/** How long the share button says "Copied". */
export const SHARE_NOTE_MS = 2000;

/** Coming back after this long away counts as a new session. */
export const SESSION_GAP_MS = 30 * 60 * 1000;
/** Only the latest runs keep their level, so the saved data stays small. */
export const RUN_LEVELS_KEPT = 100;
/** A tap this soon after the walk ends was meant for the walk, so it doesn't skip the reveal. */
export const SKIP_GUARD_MS = 700;
/**
 * The pop-up ignores taps this soon after it opens or changes screens. It covers where players tap to
 * skip, and "Lights on" sits where "Next room" was.
 */
export const POPUP_GUARD_MS = 400;
export const POPUP_FADE_MS = 200;

/** These only choose which funny line fits the walk. Quicker than this is a dash. */
export const FAST_WALK_MS = 2500;
/** This long or longer is a slow, careful walk. The limit is `walkMs` in difficulty(). */
export const SLOW_WALK_MS = 6500;
/** This many bumps gets a line about the mess instead of one item. */
export const MANY_BUMPS = 3;
/** A failed walk that ends this close to the candle nearly made it. */
export const ALMOST_DISTANCE = 30;
/** A walk that ends this close to where it began barely left the bed. */
export const BARELY_DISTANCE = 25;
