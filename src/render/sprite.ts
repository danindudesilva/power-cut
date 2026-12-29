// Draws a thing once, then reuses the picture. Shapes with shading are too slow to redraw every frame.
import { createPen, type Pen } from "./pen";
import { COLORS, SHADOW, type ColorName } from "./theme";
import type { Ctx } from "./shapes";

/** Room around the thing for its outline, in world units. */
const PAD = 2;
/** A room needs about 30. More pile up only when the screen changes size. */
const MOST_KEPT = 120;

type Look = { turned?: boolean; awake?: boolean };
const kept = new Map<string, HTMLCanvasElement>();

function keep(key: string, w: number, h: number, draw: (ctx: Ctx) => void): HTMLCanvasElement {
  const old = kept.get(key);
  if (old) return old;
  if (kept.size >= MOST_KEPT) kept.clear();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  kept.set(key, canvas);
  return canvas;
}

/**
 * Draws a thing with its shadow. `x`, `y`, `w` and `h` are its box in the room; `draw` works in its
 * natural direction, wider than tall, from the top left corner. `flash` washes it with cream.
 */
export function stamp(
  ctx: Ctx,
  name: string,
  box: { x: number; y: number; w: number; h: number },
  draw: (pen: Pen) => void,
  { turned = false, awake = false, swing = 0, flash = 0 }: Look & { swing?: number; flash?: number } = {},
) {
  const scale = ctx.getTransform().a;
  const width = Math.ceil((box.w + PAD * 2) * scale);
  const height = Math.ceil((box.h + PAD * 2) * scale);
  const key = `${name} ${turned} ${awake} ${width} ${height}`;

  const body = keep(key, width, height, (g) => {
    g.setTransform(scale, 0, 0, scale, PAD * scale, PAD * scale);
    g.lineCap = g.lineJoin = "round";
    if (turned) {
      g.translate(box.w, 0);
      g.rotate(Math.PI / 2);
    }
    draw(createPen(g, { turned, awake }));
  });
  const outline = (color: ColorName) =>
    keep(`${key} ${color}`, width, height, (g) => {
      g.drawImage(body, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = COLORS[color];
      g.fillRect(0, 0, width, height);
    });

  const put = (picture: HTMLCanvasElement, dx: number, dy: number) => {
    ctx.save();
    ctx.translate(box.x + box.w / 2 + dx, box.y + box.h / 2 + dy);
    const m = ctx.getTransform();
    // Whole pixels keep a still picture sharp.
    ctx.setTransform(1, 0, 0, 1, Math.round(m.e - width / 2) + width / 2, Math.round(m.f - height / 2) + height / 2);
    ctx.rotate(swing);
    ctx.drawImage(picture, -width / 2, -height / 2);
    ctx.restore();
  };
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * SHADOW.alpha;
  put(outline("ink"), SHADOW.x, SHADOW.y);
  ctx.globalAlpha = alpha;
  put(body, 0, 0);
  if (flash > 0) {
    ctx.globalAlpha = alpha * flash;
    put(outline("cream"), 0, 0);
    ctx.globalAlpha = alpha;
  }
}
