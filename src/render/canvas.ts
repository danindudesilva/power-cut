import { BED_PULSE_MS, FADE_IN_MS, FADE_OUT_MS } from "../core/config";
import type { State, Walk } from "../core/game";
import { CELL, COLS, ROWS, itemRect, type Kind, type Point, type Room } from "../core/room";

export const WORLD = { w: COLS * CELL, h: ROWS * CELL };

const DARK = "#060914";
const FLOOR = "#33405f";
const BED = "#8fa3d9";
const FLAME = "#ffd27a";
const PATH = "#ffffff";
const BUMP = "#ff5a4f";

// Plain placeholder shapes until milestone 3.
const COLOURS: Record<Kind, string> = {
  table: "#a8744a",
  sofa: "#5f9e8f",
  cupboard: "#7d5a86",
  bicycle: "#d0708f",
  dog: "#d9a566",
  chair: "#c08a4e",
  plant: "#5fae5a",
  fan: "#9fc3d9",
  bucket: "#4f86d9",
};

/** How lit the room is, from 0 (dark) to 1. */
function light(s: State, now: number): number {
  const progress = (since: number, ms: number) =>
    Math.min(Math.max((now - since) / ms, 0), 1);
  switch (s.phase) {
    case "ready":
      return 0;
    case "viewing":
    case "reveal":
      return progress(s.since, FADE_IN_MS);
    case "dark":
      return 1 - progress(s.since, FADE_OUT_MS);
    case "walking":
      return 1 - progress(s.darkSince, FADE_OUT_MS);
    case "result":
      return 1;
  }
}

/** Draws one frame. The context must be scaled so that 1 unit is 1 world unit. */
export function draw(ctx: CanvasRenderingContext2D, s: State, now: number) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  const lit = light(s, now);
  if (lit > 0) {
    ctx.globalAlpha = lit;
    drawRoom(ctx, s.room);
    ctx.globalAlpha = 1;
  }

  if (s.phase === "ready") return;
  drawBedEdge(ctx, s, now);
  drawCandle(ctx, s.room.candle);
  if (s.phase === "walking" && s.pointer !== null)
    glow(ctx, s.path[s.path.length - 1], 9, 0.35);
  if (s.phase === "reveal" || s.phase === "result") drawWalk(ctx, s.walk);
}

function drawRoom(ctx: CanvasRenderingContext2D, room: Room) {
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  const { bed } = room;
  ctx.fillStyle = BED;
  ctx.fillRect(bed.col * CELL + 1, bed.row * CELL + 1, bed.w * CELL - 2, bed.h * CELL - 2);
  for (const item of room.items) {
    const r = itemRect(item);
    ctx.fillStyle = COLOURS[item.kind];
    ctx.beginPath();
    ctx.roundRect(r.left, r.top, r.right - r.left, r.bottom - r.top, 2);
    ctx.fill();
  }
}

function drawBedEdge(ctx: CanvasRenderingContext2D, s: State, now: number) {
  const { bed } = s.room;
  let pulse = 0;
  if (s.phase === "dark" && s.pulseAt !== null) {
    const t = (now - s.pulseAt) / BED_PULSE_MS;
    if (t >= 0 && t < 1) pulse = Math.sin(t * Math.PI);
  }
  ctx.globalAlpha = 0.55 + 0.45 * pulse;
  ctx.strokeStyle = BED;
  ctx.lineWidth = 0.8 + 1.2 * pulse;
  ctx.strokeRect(bed.col * CELL + 1, bed.row * CELL + 1, bed.w * CELL - 2, bed.h * CELL - 2);
  ctx.globalAlpha = 1;
}

function drawCandle(ctx: CanvasRenderingContext2D, at: Point) {
  glow(ctx, at, 10, 0.5);
  ctx.fillStyle = FLAME;
  ctx.beginPath();
  ctx.ellipse(at.x, at.y, 1.5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function glow(ctx: CanvasRenderingContext2D, at: Point, radius: number, strength: number) {
  const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
  g.addColorStop(0, "rgba(255, 210, 122, 1)");
  g.addColorStop(1, "rgba(255, 210, 122, 0)");
  ctx.globalAlpha = strength;
  ctx.fillStyle = g;
  ctx.fillRect(at.x - radius, at.y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

function drawWalk(ctx: CanvasRenderingContext2D, walk: Walk) {
  ctx.strokeStyle = PATH;
  ctx.lineWidth = 1.2;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  for (const p of walk.path) ctx.lineTo(p.x, p.y);
  ctx.stroke();

  ctx.font = "bold 5px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  walk.bumps.forEach(({ at }, i) => {
    ctx.fillStyle = BUMP;
    ctx.beginPath();
    ctx.arc(at.x, at.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(String(i + 1), at.x, at.y + 0.3);
  });
}
