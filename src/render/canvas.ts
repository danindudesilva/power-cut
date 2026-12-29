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
import type { Pen } from "./pen";
import { line, oval, ring, roundRect, type Ctx } from "./shapes";
import { stamp } from "./sprite";
import { COLORS, FONT, GLOW, LINE, MARK, lineColor } from "./theme";

export const WORLD = { w: COLS * CELL, h: ROWS * CELL };

/** The flame would be cut off by the wall, so the candle is drawn a little below its real spot. */
const CANDLE_DROP = 2.4;
/** From the middle of the figure to its hand. */
const HAND = 5.6;
/** Marks sit beside the path so they don't cover what was hit. */
const MARK_OFFSET = 10.5;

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
  ctx.fillStyle = COLORS.night;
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
      ctx.fillStyle = COLORS.night;
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
      ctx.globalAlpha = 1;
    }
  }
  if (lit < 1) drawBedEdge(ctx, s, now, 1 - lit);

  const sinceArrival = walk?.end === "candle" ? ms - walk.replay.arriveMs : -1;
  const arrival = Math.min(Math.max(sinceArrival / ARRIVE_MS, 0), 1);
  const grow = (from: number, to: number) => from + (to - from) * arrival;
  glow(ctx, s.room.candle, grow(GLOW.radius, GLOW.arriveRadius), grow(GLOW.alpha, GLOW.arriveAlpha));

  if (s.phase === "walking" && s.pointer !== null)
    glow(ctx, s.path[s.path.length - 1], GLOW.fingerRadius, GLOW.fingerAlpha);
  if (s.phase === "result" && s.showSolution) drawSolution(ctx, s.room.solution);
  if (walk && frame) {
    ctx.globalAlpha = lit;
    drawTrail(ctx, walk, frame);
    for (const b of walk.replay.bumps)
      if (ms >= b.atMs) ring(ctx, b.at.x, b.at.y, MARK.spot, LINE.spot, COLORS.bad);
    const hurt = lastBump !== null && !frame.moving && ms < lastBump.atMs + lastBump.pauseMs;
    drawFigure(ctx, frame, hurt, ms >= walk.replay.arriveMs ? walk.end : null);
    ctx.globalAlpha = 1;
  }
  // Once the figure arrives, it holds the candle beside its face.
  const holder = sinceArrival >= 0 && frame ? frame.at : null;
  const candle = holder ? inHand(holder) : s.room.candle;
  drawCandle(ctx, candle, reduced ? 0 : arrival);
  walk?.replay.bumps.forEach((b, i) => drawMark(ctx, b, i + 1, ms - b.atMs, reduced));
  ctx.restore();
}

function drawRoom(ctx: Ctx, room: Room, replay: Replay | null, ms: number, reduced: boolean) {
  drawFloor(ctx);
  drawBed(ctx, room.bed);
  for (const item of room.items) {
    const since = ms - (replay?.bumps.find((b) => b.item.id === item.id)?.atMs ?? Infinity);
    const t = Number.isNaN(since) ? -1 : since;
    drawItem(ctx, item, t >= 0, wobbleAt(t, itemReach(item), reduced), fadeAt(t, reduced));
  }
}

/** Where a held candle goes: the right hand, or the left one beside the right wall. */
const inHand = (at: Point): Point => ({
  x: at.x + (at.x > WORLD.w - 10 ? -HAND : HAND),
  y: Math.max(at.y - 3, 5),
});

/** Washed floorboards. */
function drawFloor(ctx: Ctx) {
  ctx.fillStyle = COLORS.floor;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = COLORS.floorAlt;
  for (let col = 0; col < COLS; col += 2) ctx.fillRect(col * CELL, 0, CELL, WORLD.h);
  for (let col = 0; col < COLS; col++)
    for (let y = (col * 37) % 50; y < WORLD.h; y += 50)
      line(ctx, LINE.plank, COLORS.floorLine, col * CELL + 0.6, y, (col + 1) * CELL - 0.6, y);
}

export function drawBed(ctx: Ctx, bed: Room["bed"]) {
  const box = { x: bed.col * CELL, y: bed.row * CELL, w: bed.w * CELL, h: bed.h * CELL };
  stamp(ctx, "bed", box, bedPicture);
}
function bedPicture(p: Pen) {
  p.box(1, 1, 18, 18, 2.2, "wood");
  p.box(3.4, 12.6, 13.2, 4.8, 2, "cream");
  p.box(1.8, 1.8, 16.4, 10.4, 1.6, "blanket");
  p.dots(1.8, 1.8, 16.4, 8.6);
  p.box(1.8, 9.8, 16.4, 2.7, 1.1, "cream");
}

/** The only sign of the bed in the dark. */
function drawBedEdge(ctx: Ctx, s: State, now: number, strength: number) {
  const { bed } = s.room;
  let pulse = 0;
  if (s.phase === "dark" && s.pulseAt !== null) {
    const t = (now - s.pulseAt) / BED_PULSE_MS;
    if (t >= 0 && t < 1) pulse = Math.sin(t * Math.PI);
  }
  ctx.strokeStyle = COLORS.bedEdge;
  for (const [width, alpha] of [
    [LINE.bedHalo + 2 * pulse, GLOW.bedAlpha + 0.18 * pulse],
    [LINE.bedEdge + 0.8 * pulse, 1],
  ]) {
    ctx.globalAlpha = alpha * strength;
    ctx.lineWidth = width;
    roundRect(ctx, bed.col * CELL + 1, bed.row * CELL + 1, 18, 18, 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** `t` runs from 0 to 1 as the candle throws sparks. */
export function drawCandle(ctx: Ctx, spot: Point, t: number, burning = true) {
  const at = { x: spot.x, y: spot.y + CANDLE_DROP };
  stamp(ctx, "candle", { x: at.x - 5, y: at.y - 3, w: 10, h: 10 }, candlePicture);
  if (!burning) return line(ctx, 0.5, COLORS.ink, at.x, at.y + 0.7, at.x, at.y - 0.6);
  // A teardrop flame with a pale middle.
  for (const [size, color] of [
    [1, COLORS.flame],
    [0.5, COLORS.flameCore],
  ] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y - 6 * size - 1.3);
    ctx.bezierCurveTo(at.x + 2.6 * size, at.y - 3 * size - 1, at.x + 1.8 * size, at.y - 0.4, at.x, at.y - 0.4);
    ctx.bezierCurveTo(at.x - 1.8 * size, at.y - 0.4, at.x - 2.6 * size, at.y - 3 * size - 1, at.x, at.y - 6 * size - 1.3);
    ctx.fill();
  }
  if (t > 0 && t < 1)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const far = 5 + 13 * (1 - (1 - t) ** 2);
      ctx.globalAlpha = 1 - t;
      oval(ctx, at.x + Math.cos(a) * far, at.y + Math.sin(a) * far, 0.9, 0.9, COLORS.flame);
      ctx.globalAlpha = 1;
    }
}

function candlePicture(p: Pen) {
  p.oval(5, 8.1, 3.3, 1.2, "brass");
  p.box(3.8, 3.9, 2.4, 4.2, 0.6, "cream");
}

export function glow(ctx: Ctx, at: Point, radius: number, strength: number) {
  const g = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, radius);
  g.addColorStop(0, COLORS.glow);
  g.addColorStop(1, `${COLORS.glow}00`);
  ctx.globalAlpha = strength;
  ctx.fillStyle = g;
  ctx.fillRect(at.x - radius, at.y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

function drawTrail(ctx: Ctx, walk: Walk, frame: Frame) {
  const points = walk.path.slice(0, frame.passed).flatMap((p) => [p.x, p.y]);
  points.push(frame.at.x, frame.at.y);
  ctx.setLineDash([0.1, LINE.trailGap]);
  line(ctx, LINE.trail, COLORS.ink, ...points);
  ctx.setLineDash([]);
}

function drawSolution(ctx: Ctx, solution: Point[]) {
  const points = solution.flatMap((p) => [p.x, p.y]);
  // Solid, so it can't be mistaken for the dotted path that was walked.
  line(ctx, LINE.solutionEdge, COLORS.cream, ...points);
  line(ctx, LINE.solution, COLORS.solution, ...points);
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
  ctx.beginPath();
  for (let i = 0; i < 18; i++) {
    const r = i % 2 ? MARK.size * MARK.inner : MARK.size;
    const a = (i / 18) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = COLORS.mark;
  ctx.fill();
  ctx.strokeStyle = lineColor("brass");
  ctx.lineWidth = LINE.mark;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.font = `bold ${MARK.text}px ${FONT}`;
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
      x: Math.min(Math.max(at.x + Math.cos(a) * MARK_OFFSET, 7), WORLD.w - 7),
      y: Math.min(Math.max(at.y + Math.sin(a) * MARK_OFFSET, 7), WORLD.h - 7),
    };
  });
  const far = (p: Point) => Math.hypot(p.x - middle.x, p.y - middle.y);
  return far(sides[0]) >= far(sides[1]) ? sides[0] : sides[1];
}
