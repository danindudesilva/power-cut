import {
  ARRIVE_MS,
  BED_PULSE_MS,
  FADE_IN_MS,
  FADE_OUT_MS,
} from "../core/config";
import type { State, Walk } from "../core/game";
import { replayAt, type Frame, type Replay } from "../core/replay";
import { CELL, COLS, ROWS, type Point, type Room } from "../core/room";
import { drawCandle, glow } from "./candle";
import { fadeAt, popAt, shakeAt, wobbleAt } from "./effects";
import { drawFigure } from "./figure";
import { drawItem, itemReach } from "./furniture";
import { placeMarks } from "./marks";
import type { Pen } from "./pen";
import { line, ring, roundRect, type Ctx } from "./shapes";
import { drawScene } from "./scene";
import { stamp } from "./sprite";
import { COLORS, FONT, GLOW, LINE, MARK, lineColor } from "./theme";

export const WORLD = { w: COLS * CELL, h: ROWS * CELL };

/** From the middle of the figure to its hand. */
const HAND = 5.6;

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
  if (s.phase === "ready") return drawScene(ctx);
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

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
  if (walk && frame) {
    ctx.globalAlpha = lit;
    drawTrail(ctx, walk, frame);
    for (const b of walk.replay.bumps)
      if (ms >= b.atMs) {
        // The cream edge keeps it visible on brown furniture.
        ring(ctx, b.at.x, b.at.y, MARK.spot, LINE.spotEdge, COLORS.cream);
        ring(ctx, b.at.x, b.at.y, MARK.spot, LINE.spot, COLORS.bad);
      }
    const hurt = lastBump !== null && !frame.moving && ms < lastBump.atMs + lastBump.pauseMs;
    drawFigure(ctx, frame, hurt, ms >= walk.replay.arriveMs ? walk.end : null);
    ctx.globalAlpha = 1;
  }
  // Once the figure arrives, it holds the candle beside its face.
  const holder = sinceArrival >= 0 && frame ? frame.at : null;
  const candle = holder ? inHand(holder) : s.room.candle;
  drawCandle(ctx, candle, reduced ? 0 : arrival);
  if (walk) {
    const spots = marksFor(walk, s.room);
    walk.replay.bumps.forEach((b, i) => drawMark(ctx, spots[i], i + 1, ms - b.atMs, reduced));
  }
  ctx.restore();
  if (s.phase === "viewing" && lit < 1) {
    // The room fades in through the scene.
    ctx.globalAlpha = 1 - lit;
    drawScene(ctx);
    ctx.globalAlpha = 1;
  }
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

/** Worked out once for each walk, because the reveal draws many frames. */
const marks = new WeakMap<Walk, Point[]>();
function marksFor(walk: Walk, room: Room): Point[] {
  const known = marks.get(walk);
  if (known) return known;
  const spots = placeMarks(walk.replay.bumps, room.items, room.candle);
  marks.set(walk, spots);
  return spots;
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

function drawTrail(ctx: Ctx, walk: Walk, frame: Frame) {
  const points = walk.path.slice(0, frame.passed).flatMap((p) => [p.x, p.y]);
  points.push(frame.at.x, frame.at.y);
  ctx.setLineDash([0.1, LINE.trailGap]);
  line(ctx, LINE.trail, COLORS.ink, ...points);
  ctx.setLineDash([]);
}

/** A numbered comic-book burst beside the place it happened. */
function drawMark(ctx: Ctx, at: Point, n: number, ms: number, reduced: boolean) {
  const { scale, alpha } = popAt(ms, reduced);
  if (scale <= 0 || alpha <= 0) return;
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
