import { shareFacts, type ShareCard } from "../core/share";
import { strings } from "../strings";
import { drawCandle, glow } from "./candle";
import { drawBed, drawBurst } from "./canvas";
import { line, type Ctx } from "./shapes";
import { COLORS, FONT } from "./theme";

const WIDTH = 1080;
const HEIGHT = 1350;
/** Drawn in units of a hundredth of the width, so the picture is 100 x 125. */
const UNIT = WIDTH / 100;

const BED = { x: 50, y: 98 };
const CANDLE = { x: 50, y: 32 };
/** Keeps the bump marks off the bed and the candle. */
const BED_CLEAR = 14;
const CANDLE_CLEAR = 6;

/** The same winding line for everyone, from the bed (0) to the candle (1). It is not the real path. */
const pathAt = (t: number) => ({
  x: BED.x + 26 * Math.sin(t * Math.PI * 3),
  y: BED.y + (CANDLE.y + 4 - BED.y) * t,
});

export function drawShareImage(ctx: Ctx, card: ShareCard) {
  ctx.setTransform(UNIT, 0, 0, UNIT, 0, 0);
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, 0, 100, 125);

  const reached = card.end === "candle";
  const end = reached ? 1 : card.end === "left" ? 0 : 0.72;
  if (reached) glow(ctx, CANDLE, 34, 0.6);
  const points = Array.from({ length: 121 }, (_, i) => pathAt((i / 120) * end));
  if (end > 0) {
    const xy = points.flatMap((p) => [p.x, p.y]);
    for (const [width, colour] of [
      [6, `${COLORS.glow}1f`],
      [3.4, `${COLORS.glow}40`],
      [1.3, COLORS.flameCore],
    ] as const)
      line(ctx, width, colour, ...xy);
  }
  ctx.save();
  ctx.translate(BED.x - 10, BED.y - 7);
  drawBed(ctx, { col: 0, row: 0, w: 2, h: 2 });
  ctx.restore();
  drawCandle(ctx, CANDLE, 0, reached);

  // Evenly spaced, so they say how many bumps there were but not where.
  const reach = [0];
  for (let i = 1; i < points.length; i++)
    reach.push(reach[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const [from, to] = [BED_CLEAR, reach[reach.length - 1] - CANDLE_CLEAR];
  card.hits.forEach((_, i) => {
    const distance = from + ((to - from) * (i + 0.5)) / card.hits.length;
    const p = points[reach.findIndex((r) => r >= distance)];
    drawBurst(ctx, p.x, p.y, i + 1, 1);
  });

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.flame;
  ctx.font = `bold 9px ${FONT}`;
  ctx.fillText(strings.shareTitle(card.day), 50, 13);
  ctx.fillStyle = COLORS.cream;
  ctx.font = `5.4px ${FONT}`;
  ctx.fillText(shareFacts(card), 50, 118);
}

export function makeShareImage(card: ShareCard): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  drawShareImage(ctx, card);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
