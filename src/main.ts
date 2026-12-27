import { MAX_PIXEL_RATIO } from "./core/config";
import { cues } from "./core/cues";
import { newRun, update, type GameEvent } from "./core/game";
import type { Point } from "./core/room";
import { now } from "./platform/clock";
import { prefersReducedMotion } from "./platform/motion";
import { seedSource } from "./platform/seed";
import { createSound } from "./platform/sound";
import { loadMuted, saveMuted } from "./platform/storage";
import { WORLD, draw } from "./render/canvas";
import { createPanel } from "./render/panel";

const canvas = document.querySelector<HTMLCanvasElement>("#room")!;
const stage = document.querySelector<HTMLElement>("#stage")!;
const ctx = canvas.getContext("2d")!;
const newSeed = seedSource();
let muted = loadMuted();
const sound = createSound(muted);

let state = newRun(newSeed());
const send = (event: GameEvent) => {
  state = update(state, event, now());
};

const showPanel = createPanel({
  main() {
    sound.unlock();
    send(
      state.phase === "ready"
        ? { type: "lightsOn" }
        : { type: "next", seed: newSeed() },
    );
  },
  showMe: () => send({ type: "showMe" }),
  mute() {
    muted = !muted;
    sound.setMuted(muted);
    saveMuted(muted);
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
  state = update(state, { type: "tick" }, t);
  for (const cue of cues(last.state, state, last.t, t)) sound.play(cue);
  last = { state, t };
  draw(ctx, state, t, prefersReducedMotion());
  showPanel(state, t, muted);
  requestAnimationFrame(frame);
}
frame();
