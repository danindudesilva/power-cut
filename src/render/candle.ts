import type { Point } from "../core/room";
import type { Pen } from "./pen";
import { line, oval, type Ctx } from "./shapes";
import { stamp } from "./sprite";
import { COLORS } from "./theme";

/** The flame would be cut off by the wall, so the candle is drawn a little below its real spot. */
const CANDLE_DROP = 2.4;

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
