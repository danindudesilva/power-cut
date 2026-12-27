import type { Walk } from "../core/game";
import type { Frame } from "../core/replay";
import { line, oval, type Ctx } from "./shapes";

/** Distance covered by one step. */
const STRIDE = 7;
const SIZE = 1.35;

/** A sleepy person in pyjamas and a nightcap, seen from above. */
export function drawFigure(ctx: Ctx, f: Frame, hurt: boolean, end: Walk["end"] | null) {
  ctx.save();
  ctx.translate(f.at.x, f.at.y);
  ctx.scale(SIZE, SIZE);
  oval(ctx, 0, 0.8, 4.6, 4.4, "rgba(8, 11, 28, 0.45)");
  ctx.rotate(f.heading);
  const sitting = end === "satDown";
  const step = f.moving ? Math.sin((f.distance / STRIDE) * Math.PI) : 0;

  // Feet, arms, shoulders, head. "Forward" is to the right.
  if (sitting) {
    line(ctx, 2, "#7c93e8", 0.5, -1.6, 4, -1.8);
    line(ctx, 2, "#7c93e8", 0.5, 1.6, 4, 1.8);
    oval(ctx, 5, -1.8, 1.1, 1, "#f1c39b");
    oval(ctx, 5, 1.8, 1.1, 1, "#f1c39b");
  } else {
    oval(ctx, step * 2.6 + 0.3, -1.7, 1.7, 1, "#f1c39b");
    oval(ctx, -step * 2.6 + 0.3, 1.7, 1.7, 1, "#f1c39b");
  }
  // Arms feel the way ahead, and fly up on a bump.
  const reach = hurt ? 0.6 : 3.2;
  const spread = hurt ? 5.4 : 2.9;
  line(ctx, 1.7, "#7c93e8", 0, -3, reach, -spread);
  line(ctx, 1.7, "#7c93e8", 0, 3, reach, spread);
  oval(ctx, reach + 0.4, -spread, 0.9, 0.9, "#f1c39b");
  oval(ctx, reach + 0.4, spread, 0.9, 0.9, "#f1c39b");
  oval(ctx, -0.2, 0, 2.3, 3.8, "#9fb2ff");
  line(ctx, 0.4, "#e8edff", -0.9, -2.8, -0.9, 2.8);
  oval(ctx, 0.6, 0, 2.3, 2.3, "#f1c39b");
  // Nightcap, flopping behind.
  ctx.fillStyle = "#e8505b";
  ctx.beginPath();
  ctx.arc(0.2, 0, 2.2, Math.PI / 2, -Math.PI / 2);
  ctx.quadraticCurveTo(-2.5, -1.6, -5, step * 0.8 + 0.6);
  ctx.quadraticCurveTo(-2.5, 1.8, 0.2, 2.2);
  ctx.fill();
  line(ctx, 0.9, "#fff", 0.5, -2.1, 0.5, 2.1);
  oval(ctx, -5, step * 0.8 + 0.6, 1.1, 1.1, "#fff");
  ctx.restore();
}
