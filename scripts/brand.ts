// The icon and link preview, drawn with the game's own shapes. Run `npm run images` after a change.
import { buildReplay, replayAt } from "../src/core/replay";
import type { Item, Kind } from "../src/core/room";
import { drawCandle, glow } from "../src/render/candle";
import { drawBed, drawBurst } from "../src/render/canvas";
import { drawFigure } from "../src/render/figure";
import { drawItem } from "../src/render/furniture";
import { line, type Ctx } from "../src/render/shapes";
import { COLORS, FONT, LINE } from "../src/render/theme";
import { strings } from "../src/strings";

export function drawIcon(ctx: Ctx, size: number) {
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, size, size);
  // The candle is about 9 units tall, and its middle is a little above its own zero point.
  ctx.scale(size / 14, size / 14);
  glow(ctx, { x: 7, y: 6.6 }, 9, 0.75);
  drawCandle(ctx, { x: 7, y: 8.2 }, 0);
}

/** 1200 x 630. A made-up scene, not a real room. */
export function drawPreview(ctx: Ctx) {
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.scale(10, 10);
  const item = (kind: Kind, col: number, row: number, w: number, h: number): Item => ({
    id: 0,
    kind,
    col,
    row,
    w,
    h,
  });
  const path = [
    { x: 14, y: 46 },
    { x: 30, y: 53 },
    { x: 50, y: 50 },
    { x: 70, y: 45 },
  ];
  ctx.setLineDash([0.1, LINE.trailGap]);
  line(ctx, LINE.trail, COLORS.cream, ...path.flatMap((p) => [p.x, p.y]));
  ctx.setLineDash([]);

  // Room shapes are drawn upright, so the scene is laid out from left to right.
  ctx.save();
  ctx.translate(3, 36);
  drawBed(ctx, { col: 0, row: 0, w: 2, h: 2 });
  ctx.restore();
  ctx.save();
  ctx.translate(-2, 6);
  drawItem(ctx, item("dog", 4, 4, 2, 1), true, 0, 0);
  drawItem(ctx, item("chair", 8, 3, 1, 1), false, 0, 0);
  ctx.restore();

  drawBurst(ctx, 44, 40, 1, 1.1);
  const replay = buildReplay(path, []);
  drawFigure(ctx, replayAt(replay, replay.arriveMs - 60), false, null);

  glow(ctx, { x: 104, y: 40 }, 34, 0.7);
  ctx.save();
  ctx.translate(104, 42);
  ctx.scale(2, 2);
  drawCandle(ctx, { x: 0, y: 0 }, 0);
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLORS.flame;
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(strings.title, 5, 15);
  ctx.fillStyle = COLORS.cream;
  ctx.font = `4.2px ${FONT}`;
  ctx.fillText(strings.tagline, 5.4, 23);
}
