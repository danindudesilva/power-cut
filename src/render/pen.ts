// How every shape is inked: flat colour, a shaded lower right and a thin outline in its own colour.
import { COLORS, DETAIL_ALPHA, DOTS_ALPHA, LINE, SHADE, lineColor, type ColorName } from "./theme";
import type { Ctx } from "./shapes";

type Spot = [x: number, y: number];
export type Pen = ReturnType<typeof createPen>;

/** A Path2D version of roundRect, which is missing on iPhones before iOS 16. */
function roundedBox(x: number, y: number, w: number, h: number, r: number): Path2D {
  const path = new Path2D();
  const radius = Math.min(r, w / 2, h / 2);
  path.moveTo(x + radius, y);
  path.arcTo(x + w, y, x + w, y + h, radius);
  path.arcTo(x + w, y + h, x, y + h, radius);
  path.arcTo(x, y + h, x, y, radius);
  path.arcTo(x, y, x + w, y, radius);
  path.closePath();
  return path;
}

/**
 * `turned` says that the item was rotated a quarter turn, so that light still comes from the top
 * left and faces stay upright. `awake` opens the eyes. `scale` is how much the drawing is enlarged,
 * so that outlines and shading keep the same size as everywhere else.
 */
export function createPen(ctx: Ctx, { turned = false, awake = false, scale = 1 } = {}) {
  const outlineWidth = LINE.outline / scale;
  const shade = { x: SHADE.x / scale, y: SHADE.y / scale };

  function paint(path: Path2D, color: ColorName, outline = true) {
    ctx.fillStyle = COLORS[color];
    ctx.fill(path);
    ctx.save();
    ctx.clip(path);
    const rest = new Path2D();
    rest.rect(-9, -9, 60, 60);
    const [dx, dy] = turned ? [shade.y, -shade.x] : [shade.x, shade.y];
    const shift = new DOMMatrix([1, 0, 0, 1, dx, dy]);
    rest.addPath(path, shift);
    ctx.globalAlpha *= SHADE.alpha;
    ctx.fillStyle = COLORS.ink;
    ctx.fill(rest, "evenodd");
    ctx.restore();
    if (!outline) return;
    ctx.strokeStyle = lineColor(color);
    ctx.lineWidth = outlineWidth;
    ctx.stroke(path);
  }

  function stroke(width: number, color: string, points: Spot[]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.stroke();
  }

  function upright(x: number, y: number, draw: () => void) {
    ctx.save();
    ctx.translate(x, y);
    if (turned) ctx.rotate(-Math.PI / 2);
    draw();
    ctx.restore();
  }

  function eyeball(size: number, open: boolean) {
    ctx.strokeStyle = COLORS.ink;
    if (!open) {
      ctx.lineWidth = Math.max(0.5, size * 0.32);
      ctx.beginPath();
      ctx.arc(0, -size * 0.15, size * 0.7, 0.25, Math.PI - 0.25);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = COLORS.eyeWhite;
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.8, size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // A pupil with a slice missing, as in old cartoons.
    ctx.fillStyle = COLORS.ink;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.15);
    ctx.arc(0, size * 0.15, size * 0.55, -0.2, Math.PI * 2 - 0.95);
    ctx.fill();
  }

  function pair(gap: number, y: number, draw: (side: number) => void) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate((side * gap) / 2, y);
      draw(side);
      ctx.restore();
    }
  }

  return {
    box(x: number, y: number, w: number, h: number, r: number, color: ColorName) {
      paint(roundedBox(x, y, w, h, r), color);
    },
    oval(x: number, y: number, rx: number, ry: number, color: ColorName, { turn = 0, outline = true } = {}) {
      const path = new Path2D();
      path.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
      paint(path, color, outline);
    },
    shape(points: Spot[], color: ColorName) {
      const path = new Path2D();
      for (const [x, y] of points) path.lineTo(x, y);
      path.closePath();
      paint(path, color);
    },
    /** A coloured bar with an outline. */
    bar(points: Spot[], width: number, color: ColorName) {
      stroke(width + outlineWidth * 2, lineColor(color), points);
      stroke(width, COLORS[color], points);
    },
    /** A thin dark line inside a shape. */
    detail(points: Spot[], width: number) {
      ctx.save();
      ctx.globalAlpha *= DETAIL_ALPHA;
      stroke(width, COLORS.ink, points);
      ctx.restore();
    },
    wheel(x: number, y: number, r: number) {
      ctx.strokeStyle = COLORS.tyre;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(x, y, r - 0.5, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const dx = Math.cos((i * Math.PI) / 4) * r * 0.8;
        const dy = Math.sin((i * Math.PI) / 4) * r * 0.8;
        stroke(0.22, COLORS.tyre, [[x - dx, y - dy], [x + dx, y + dy]]);
      }
    },
    dots(x: number, y: number, w: number, h: number) {
      ctx.save();
      ctx.globalAlpha *= DOTS_ALPHA;
      ctx.fillStyle = COLORS.cream;
      for (let dx = 2.2; dx < w - 1; dx += 4)
        for (let dy = 2.2; dy < h - 1; dy += 4) {
          ctx.beginPath();
          ctx.arc(x + dx, y + dy, 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.restore();
    },
    eye(x: number, y: number, size: number, open = awake) {
      upright(x, y, () => eyeball(size, open));
    },
    /** Eyes only, for things too small for a whole face. */
    smallFace(x: number, y: number, size: number) {
      upright(x, y, () => pair(2.3, 0, () => eyeball(size * (awake ? 1.05 : 0.9), awake)));
    },
    /** Asleep, or cross with whoever just walked into it. */
    face(x: number, y: number, size: number, gap = size * 1.9) {
      upright(x, y, () => {
        pair(gap, -size * 0.35, (side) => {
          eyeball(size * 0.72, awake);
          if (awake)
            stroke(Math.max(0.6, size * 0.28), COLORS.ink, [
              [side * size * 0.85, -size * 1.25],
              [-side * size * 0.55, -size * 0.75],
            ]);
        });
        ctx.lineWidth = Math.max(0.5, size * 0.24);
        ctx.strokeStyle = COLORS.ink;
        ctx.beginPath();
        if (awake) {
          ctx.fillStyle = COLORS.mouth;
          ctx.ellipse(0, size, size * 0.72, size * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else ctx.ellipse(0, size * 0.85, size * 0.28, size * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    },
  };
}
