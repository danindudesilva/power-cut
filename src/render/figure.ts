import type { Walk } from "../core/game";
import type { Frame } from "../core/replay";
import { createPen } from "./pen";
import { oval, type Ctx } from "./shapes";
import { COLORS, SHADOW } from "./theme";

/** Distance covered by one step. */
const STRIDE = 7;
const SIZE = 1.35;

/** A sleepy person in pyjamas and a nightcap. Always faces the player, like the furniture. */
export function drawFigure(ctx: Ctx, f: Frame, hurt: boolean, end: Walk["end"] | null) {
  const sitting = end === "satDown";
  const step = f.moving ? Math.sin((f.distance / STRIDE) * Math.PI) : 0;
  ctx.save();
  ctx.translate(f.at.x, f.at.y);
  ctx.scale(SIZE, SIZE);
  ctx.lineCap = ctx.lineJoin = "round";
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * SHADOW.alpha;
  oval(ctx, SHADOW.x, 3.4, 3.2, 1.6, COLORS.ink);
  ctx.globalAlpha = alpha;

  const p = createPen(ctx, { scale: SIZE });
  if (sitting) for (const x of [-1.6, 1.6]) p.oval(x, 4, 0.9, 1.1, "skin");
  else for (const side of [-1, 1]) p.oval(side * 1.1, 3.6 - Math.max(0, side * step) * 1.2, 1, 0.7, "skin");
  // Leans from foot to foot.
  ctx.rotate(step * 0.09);
  // Arms feel the way ahead, and fly up on a bump.
  for (const side of [-1, 1]) {
    const hand = hurt ? { x: 3.9, y: -2.6 } : sitting ? { x: 2.6, y: 2.9 } : { x: 3.7, y: 0.6 };
    p.bar([[side * 1.6, 1.2], [side * hand.x, hand.y]], 1, "pyjama");
    p.oval(side * hand.x, hand.y, 0.65, 0.65, "skin");
  }
  p.oval(0, 1.7, 2.3, 2, "pyjama");
  p.oval(0, -1, 2, 1.9, "skin");
  p.shape([[-2.1, -1.6], [0, -4.4], [2.1, -1.6]], "cap");
  p.oval(1, -4.6, 0.8, 0.8, "cream");
  for (const x of [-0.8, 0.8]) p.eye(x, -0.8, hurt ? 0.7 : 0.45, !sitting);
  ctx.restore();
}
