import { newRun, update, type GameEvent } from "./core/game";
import type { Point } from "./core/room";
import { now } from "./platform/clock";
import { seedSource } from "./platform/seed";
import { WORLD, draw } from "./render/canvas";
import { createPanel } from "./render/panel";

const canvas = document.querySelector<HTMLCanvasElement>("#room")!;
const stage = document.querySelector<HTMLElement>("#stage")!;
const ctx = canvas.getContext("2d")!;
const newSeed = seedSource();

let state = newRun(newSeed());
const send = (event: GameEvent) => {
  state = update(state, event, now());
};

const showPanel = createPanel(() =>
  send(
    state.phase === "ready"
      ? { type: "lightsOn" }
      : { type: "next", seed: newSeed() },
  ),
);

/** Fits the room into the space it has, keeping its proportions. */
function resize() {
  const scale = Math.min(stage.clientWidth / WORLD.w, stage.clientHeight / WORLD.h);
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${WORLD.w * scale}px`;
  canvas.style.height = `${WORLD.h * scale}px`;
  canvas.width = Math.round(WORLD.w * scale * dpr);
  canvas.height = Math.round(WORLD.h * scale * dpr);
  ctx.setTransform(canvas.width / WORLD.w, 0, 0, canvas.height / WORLD.h, 0, 0);
  // Resizing clears the canvas, so draw again before the browser paints.
  draw(ctx, state, now());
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

function frame() {
  send({ type: "tick" });
  const t = now();
  draw(ctx, state, t);
  showPanel(state, t);
  requestAnimationFrame(frame);
}
frame();
