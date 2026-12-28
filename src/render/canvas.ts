import {
  ARRIVE_MS,
  BED_PULSE_MS,
  FADE_IN_MS,
  FADE_OUT_MS,
} from "../core/config";
import type { State, Walk } from "../core/game";
import { replayAt, type Frame, type Replay, type ReplayBump } from "../core/replay";
import { CELL, COLS, ROWS, type Point, type Room } from "../core/room";
import { fadeAt, popAt, shakeAt, wobbleAt } from "./effects";
import { drawFigure } from "./figure";
import { drawItem, itemReach } from "./furniture";
import { line, oval, rect, ring, roundRect, type Ctx } from "./shapes";

export const WORLD = { w: COLS * CELL, h: ROWS * CELL };

const DARK = "#060914";
const FLOOR = "#2b3557";
const FLOOR_LINE = "#232c4a";
const BED_EDGE = "#9fb2ff";
const FLAME = "#ffd27a";
const TRAIL = "#fff3d6";
const MARK = "#ff4b3e";
const SOLUTION = "#7dffb0";
const MARK_SIZE = 4.4;
/** Marks sit beside the path so they don't cover what was hit. */
const MARK_OFFSET = 9.5;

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

/** False when the picture stays the same until the state changes, so there is no need to redraw. */
export function isMoving(s: State, now: number): boolean {
  switch (s.phase) {
    case "ready":
    case "result":
      return false;
    case "viewing":
      return now < s.since + FADE_IN_MS;
    case "dark":
      return (
        now < s.since + FADE_OUT_MS || (s.pulseAt !== null && now < s.pulseAt + BED_PULSE_MS)
      );
    case "walking":
      return now < s.darkSince + FADE_OUT_MS;
    case "reveal":
      return true;
  }
}

/** Draws one frame. The context must be scaled so that 1 unit is 1 world unit. */
export function draw(ctx: Ctx, s: State, now: number, reduced: boolean) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  if (s.phase === "ready") return;

  const walk = s.phase === "reveal" || s.phase === "result" ? s.walk : null;
  const ms = s.phase === "reveal" ? now - s.since : Infinity;
  const frame = walk && replayAt(walk.replay, ms);
  const lastBump = walk && frame && frame.bumps > 0 ? walk.replay.bumps[frame.bumps - 1] : null;

  ctx.save();
  if (lastBump) {
    const push = shakeAt(ms - lastBump.atMs, reduced);
    ctx.translate(push.x, push.y);
  }

  const lit = light(s, now);
  if (lit > 0) {
    drawRoom(ctx, s.room, walk?.replay ?? null, ms, reduced);
    if (lit < 1) {
      ctx.globalAlpha = 1 - lit;
      ctx.fillStyle = DARK;
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
      ctx.globalAlpha = 1;
    }
  }
  if (lit < 1) drawBedEdge(ctx, s, now, 1 - lit);

  const sinceArrival = walk?.end === "candle" ? ms - walk.replay.arriveMs : -1;
  const arrival = Math.min(Math.max(sinceArrival / ARRIVE_MS, 0), 1);
  glow(ctx, s.room.candle, 12 + 12 * arrival, 0.55 + 0.25 * arrival);

  if (s.phase === "walking" && s.pointer !== null)
    glow(ctx, s.path[s.path.length - 1], 9, 0.35);
  if (s.phase === "result" && s.showSolution) drawSolution(ctx, s.room.solution);
  if (walk && frame) {
    ctx.globalAlpha = lit;
    drawTrail(ctx, walk, frame);
    for (const b of walk.replay.bumps)
      if (ms >= b.atMs) ring(ctx, b.at.x, b.at.y, 1.3, 0.8, MARK);
    const hurt = lastBump !== null && !frame.moving && ms < lastBump.atMs + lastBump.pauseMs;
    drawFigure(ctx, frame, hurt, ms >= walk.replay.arriveMs ? walk.end : null);
    ctx.globalAlpha = 1;
  }
  // In front of the figure, as if it has just been picked up.
  drawCandle(ctx, s.room.candle, reduced ? 0 : arrival);
  walk?.replay.bumps.forEach((b, i) => drawMark(ctx, b, i + 1, ms - b.atMs, reduced));
  ctx.restore();
}

function drawRoom(ctx: Ctx, room: Room, replay: Replay | null, ms: number, reduced: boolean) {
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // Floorboards.
  for (let x = 0; x <= WORLD.w; x += 12.5) line(ctx, 0.4, FLOOR_LINE, x, 0, x, WORLD.h);
  for (let i = 0; i < 16; i++) {
    const x = (i % 8) * 12.5;
    const y = ((i * 29) % 140) + 5;
    line(ctx, 0.4, FLOOR_LINE, x, y, x + 12.5, y);
  }
  drawBed(ctx, room.bed);
  for (const item of room.items) {
    const since = ms - (replay?.bumps.find((b) => b.item.id === item.id)?.atMs ?? Infinity);
    const t = Number.isNaN(since) ? -1 : since;
    drawItem(ctx, item, t >= 0, wobbleAt(t, itemReach(item), reduced), fadeAt(t, reduced));
  }
}

export function drawBed(ctx: Ctx, bed: Room["bed"]) {
  const x = bed.col * CELL;
  const y = bed.row * CELL;
  rect(ctx, x + 1, y + 1, 18, 18, 1.5, "#6b4a35");
  rect(ctx, x + 2, y + 1.6, 16, 15.8, 1.5, "#eef1ff");
  rect(ctx, x + 2, y + 1.6, 16, 9.4, 1.5, "#6f83dc");
  rect(ctx, x + 2, y + 9, 16, 2.4, 0.8, "#b9c6ff");
  rect(ctx, x + 3, y + 12.4, 6.4, 4, 1.4, "#ffffff");
  rect(ctx, x + 10.6, y + 12.4, 6.4, 4, 1.4, "#ffffff");
  ctx.strokeStyle = "#c4cce8";
  ctx.lineWidth = 0.3;
  ctx.strokeRect(x + 3.4, y + 12.8, 5.6, 3.2);
  ctx.strokeRect(x + 11, y + 12.8, 5.6, 3.2);
}

/** The only sign of the bed in the dark. */
function drawBedEdge(ctx: Ctx, s: State, now: number, strength: number) {
  const { bed } = s.room;
  let pulse = 0;
  if (s.phase === "dark" && s.pulseAt !== null) {
    const t = (now - s.pulseAt) / BED_PULSE_MS;
    if (t >= 0 && t < 1) pulse = Math.sin(t * Math.PI);
  }
  ctx.strokeStyle = BED_EDGE;
  for (const [width, alpha] of [
    [3.2 + 2 * pulse, 0.12 + 0.18 * pulse],
    [0.8 + 0.8 * pulse, 0.6 + 0.4 * pulse],
  ]) {
    ctx.globalAlpha = alpha * strength;
    ctx.lineWidth = width;
    roundRect(ctx, bed.col * CELL + 1, bed.row * CELL + 1, 18, 18, 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** `t` runs from 0 to 1 as the candle throws sparks. */
export function drawCandle(ctx: Ctx, at: Point, t: number, burning = true) {
  oval(ctx, at.x, at.y + 1.6, 4, 2.6, "rgba(196, 146, 74, 0.55)");
  rect(ctx, at.x - 1.3, at.y - 0.6, 2.6, 3.2, 0.7, "#fff3d6");
  if (!burning) return line(ctx, 0.5, "#5a4a3a", at.x, at.y - 0.6, at.x, at.y - 1.8);
  // A teardrop flame.
  ctx.fillStyle = FLAME;
  ctx.beginPath();
  ctx.moveTo(at.x, at.y - 5);
  ctx.quadraticCurveTo(at.x + 2.6, at.y - 1.6, at.x, at.y - 0.4);
  ctx.quadraticCurveTo(at.x - 2.6, at.y - 1.6, at.x, at.y - 5);
  ctx.fill();
  if (t > 0 && t < 1)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const far = 5 + 13 * (1 - (1 - t) ** 2);
      ctx.globalAlpha = 1 - t;
      oval(ctx, at.x + Math.cos(a) * far, at.y + Math.sin(a) * far, 0.9, 0.9, FLAME);
      ctx.globalAlpha = 1;
    }
}

export function glow(ctx: Ctx, at: Point, radius: number, strength: number) {
  const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
  g.addColorStop(0, "rgba(255, 210, 122, 1)");
  g.addColorStop(1, "rgba(255, 210, 122, 0)");
  ctx.globalAlpha = strength;
  ctx.fillStyle = g;
  ctx.fillRect(at.x - radius, at.y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

function drawTrail(ctx: Ctx, walk: Walk, frame: Frame) {
  const points = walk.path.slice(0, frame.passed).flatMap((p) => [p.x, p.y]);
  points.push(frame.at.x, frame.at.y);
  line(ctx, 2.6, "rgba(8, 11, 28, 0.45)", ...points);
  line(ctx, 1.2, TRAIL, ...points);
}

function drawSolution(ctx: Ctx, solution: Point[]) {
  const points = solution.flatMap((p) => [p.x, p.y]);
  line(ctx, 3, "rgba(8, 11, 28, 0.5)", ...points);
  ctx.setLineDash([0.1, 3.4]);
  line(ctx, 1.9, SOLUTION, ...points);
  ctx.setLineDash([]);
}

/** A numbered comic-book burst beside the place it happened. */
function drawMark(ctx: Ctx, b: ReplayBump, n: number, ms: number, reduced: boolean) {
  const { scale, alpha } = popAt(ms, reduced);
  if (scale <= 0 || alpha <= 0) return;
  const at = markPosition(b);
  ctx.globalAlpha = alpha;
  drawBurst(ctx, at.x, at.y, n, scale);
  ctx.globalAlpha = 1;
}

export function drawBurst(ctx: Ctx, x: number, y: number, n: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (const [size, colour] of [
    [MARK_SIZE + 0.9, "#fff"],
    [MARK_SIZE, MARK],
  ] as const) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (let i = 0; i < 18; i++) {
      const r = i % 2 ? size * 0.76 : size;
      const a = (i / 18) * Math.PI * 2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#fff";
  ctx.font = "bold 5.4px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(n), 0, 0.4);
  ctx.restore();
}

/** To the left or right of the path, whichever is further from the middle of the item. */
function markPosition({ at, item, heading }: ReplayBump): Point {
  const middle = { x: (item.col + item.w / 2) * CELL, y: (item.row + item.h / 2) * CELL };
  const sides = [1, -1].map((side) => {
    const a = heading + (side * Math.PI) / 2;
    return {
      x: Math.min(Math.max(at.x + Math.cos(a) * MARK_OFFSET, 6), WORLD.w - 6),
      y: Math.min(Math.max(at.y + Math.sin(a) * MARK_OFFSET, 6), WORLD.h - 6),
    };
  });
  const far = (p: Point) => Math.hypot(p.x - middle.x, p.y - middle.y);
  return far(sides[0]) >= far(sides[1]) ? sides[0] : sides[1];
}
