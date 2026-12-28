import { MAX_PIXEL_RATIO, SHARE_NOTE_MS } from "./core/config";
import { cues } from "./core/cues";
import { dailyPending, openDaily, record } from "./core/daily";
import { newRun, update, type GameEvent, type State } from "./core/game";
import type { Point } from "./core/room";
import { shareCard, shareText } from "./core/share";
import { dayNumber, msToMidnight, wallClock } from "./platform/calendar";
import { now } from "./platform/clock";
import { prefersReducedMotion } from "./platform/motion";
import { seedSource } from "./platform/seed";
import { shareResult } from "./platform/share";
import { createSound } from "./platform/sound";
import { loadSave, storeSave } from "./platform/storage";
import { WORLD, draw } from "./render/canvas";
import { createPanel } from "./render/panel";
import { makeShareImage } from "./render/shareImage";
import { strings } from "./strings";

const canvas = document.querySelector<HTMLCanvasElement>("#room")!;
const stage = document.querySelector<HTMLElement>("#stage")!;
const ctx = canvas.getContext("2d")!;
const newSeed = seedSource();
const today = () => dayNumber(wallClock());

let save = loadSave();
const sound = createSound(save.settings.muted);
let state = newRun(newSeed());
/** The endless run, while the player is in the daily room. */
let parked: State | null = null;

function keep(next: typeof save) {
  if (next === save) return;
  save = next;
  storeSave(save);
}
function step(event: GameEvent, t: number) {
  const before = state;
  state = update(before, event, t);
  keep(record(save, before, state));
}
const send = (event: GameEvent) => step(event, now());

function enterDaily() {
  if (!state.daily) parked = state;
  const opened = openDaily(save, today());
  state = opened.state;
  keep(opened.save);
}
// A reload in the middle of today's attempt goes straight back to it.
if (dailyPending(save, today())) enterDaily();

// Another tab may have played today's room.
window.addEventListener("storage", () => {
  save = loadSave();
  sound.setMuted(save.settings.muted);
});

/** The image is made as soon as there is a result, because sharing must start right after the tap. */
let shareable: { walk: object; text: string; image: Promise<Blob | null> } | null = null;
function prepareShare() {
  if (state.phase !== "result" || !state.daily || shareable?.walk === state.walk) return;
  const card = shareCard(state.walk, state.daily.day);
  shareable = {
    walk: state.walk,
    text: shareText(card, location.origin + location.pathname),
    image: makeShareImage(card).catch(() => null),
  };
}
let shareNote: { text: string; until: number } | null = null;
let sharing = false;
async function share() {
  if (!shareable || sharing) return;
  sharing = true;
  try {
    const outcome = await shareResult(shareable.text, await shareable.image);
    if (outcome === "copied" || outcome === "failed")
      shareNote = {
        text: outcome === "copied" ? strings.copied : strings.shareFailed,
        until: now() + SHARE_NOTE_MS,
      };
  } finally {
    sharing = false;
  }
}

const showPanel = createPanel({
  main() {
    sound.unlock();
    const starting = state.phase === "ready";
    // Checks the day again: midnight may have passed, or another tab may have played.
    if (state.daily) enterDaily();
    if (!starting) send({ type: "next", seed: newSeed() });
    else if (state.phase === "ready") send({ type: "lightsOn" });
  },
  showMe: () => send({ type: "showMe" }),
  share: () => void share(),
  mode() {
    if (!state.daily) return enterDaily();
    state = parked ?? newRun(newSeed());
    parked = null;
  },
  mute() {
    const muted = !save.settings.muted;
    sound.setMuted(muted);
    keep({ ...save, settings: { ...save.settings, muted } });
  },
});

/** Fits the room into the space it has, keeping its proportions. */
function resize() {
  const scale = Math.min(stage.clientWidth / WORLD.w, stage.clientHeight / WORLD.h);
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  canvas.style.width = `${WORLD.w * scale}px`;
  canvas.style.height = `${WORLD.h * scale}px`;
  canvas.width = Math.round(WORLD.w * scale * dpr);
  canvas.height = Math.round(WORLD.h * scale * dpr);
  ctx.setTransform(canvas.width / WORLD.w, 0, 0, canvas.height / WORLD.h, 0, 0);
  // Resizing clears the canvas, so draw again before the browser paints.
  draw(ctx, state, now(), prefersReducedMotion());
}
new ResizeObserver(resize).observe(stage);

function toWorld(e: PointerEvent): Point {
  const box = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - box.left) / box.width) * WORLD.w,
    y: ((e.clientY - box.top) / box.height) * WORLD.h,
  };
}

canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  if (state.phase === "reveal") return send({ type: "skip" });
  // Keeps the walk going when the finger slides off the canvas.
  canvas.setPointerCapture(e.pointerId);
  send({ type: "down", id: e.pointerId, at: toWorld(e) });
});
canvas.addEventListener("pointermove", (e) => {
  const all = e.getCoalescedEvents?.() ?? [];
  const points = (all.length > 0 ? all : [e]).map(toWorld);
  send({ type: "move", id: e.pointerId, points });
});
for (const type of ["pointerup", "pointercancel"] as const)
  canvas.addEventListener(type, (e) => send({ type: "up", id: e.pointerId }));

// Stops iPhone edge swipes, the magnifier and long-press menus from interrupting a walk.
canvas.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

document.addEventListener("visibilitychange", () => {
  if (document.hidden) send({ type: "hidden", seed: newSeed() });
});

let last = { state, t: now() };
function frame() {
  const t = now();
  step({ type: "tick" }, t);
  for (const cue of cues(last.state, state, last.t, t)) sound.play(cue);
  last = { state, t };
  draw(ctx, state, t, prefersReducedMotion());
  prepareShare();
  if (shareNote && t > shareNote.until) shareNote = null;
  const date = wallClock();
  showPanel(state, t, {
    save,
    today: dayNumber(date),
    msToMidnight: msToMidnight(date),
    shareNote: shareNote?.text ?? null,
  });
  requestAnimationFrame(frame);
}
frame();
