// The picture behind "Lights on". It is the same for every room and seen from the side, so it can't
// give anything away.
import { drawCandle, glow } from "./candle";
import { drawItem } from "./furniture";
import { createPen, type Pen } from "./pen";
import { line, oval, type Ctx } from "./shapes";
import { COLORS, FONT, SCENE, lineColor } from "./theme";

const W = 100;
const H = 150;
const FLOOR = 126;
const GLASS = { x: 31.5, y: 9.5, w: 37, h: 35 };

/** Drawn once for each size of the room, then reused. */
let kept: HTMLCanvasElement | null = null;

export function drawScene(ctx: Ctx) {
  const { width, height } = ctx.canvas;
  if (kept?.width !== width || kept.height !== height) {
    kept = Object.assign(document.createElement("canvas"), { width, height });
    const g = kept.getContext("2d")!;
    g.scale(width / W, height / H);
    paintScene(g);
  }
  // Pixel for pixel, so that it stays sharp.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(kept, 0, 0);
  ctx.restore();
}

function paintScene(ctx: Ctx) {
  // A solid base. Without it, the seam between wall and floor lets a little of the lit room through.
  fill(ctx, COLORS.night, 1, 0, 0, W, H);
  drawWalls(ctx);
  drawBedroom(ctx);
  // Night falls on everything so far. What comes after it gives light.
  fill(ctx, COLORS.night, SCENE.dark, 0, 0, W, H);
  drawWindow(ctx);
  glow(ctx, { x: 81.5, y: 113 }, SCENE.glowRadius, SCENE.glowAlpha);
  ctx.save();
  ctx.translate(81.5, 116.5);
  ctx.scale(1.25, 1.25);
  drawCandle(ctx, { x: 0, y: -2.2 }, 0);
  ctx.restore();
  drawSnore(ctx);
}

function fill(ctx: Ctx, color: string, alpha: number, x: number, y: number, w: number, h: number) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 1;
}

/** Draws one thing from its own top left corner. */
function at(ctx: Ctx, x: number, y: number, scale: number, draw: (p: Pen) => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = ctx.lineJoin = "round";
  draw(createPen(ctx, { scale }));
  ctx.restore();
}

function drawWalls(ctx: Ctx) {
  fill(ctx, COLORS.case, 1, 0, 0, W, FLOOR);
  for (let x = 5; x < W; x += 10) fill(ctx, COLORS.cream, 0.07, x, 0, 4, FLOOR);
  fill(ctx, COLORS.wood, 1, 0, FLOOR, W, H - FLOOR);
  for (const y of [133, 141]) line(ctx, 0.45, lineColor("wood"), 0, y, W, y);
  fill(ctx, COLORS.cream, 1, 0, FLOOR - 2.5, W, 2.5);
}

function drawBedroom(ctx: Ctx) {
  // The window frame.
  at(ctx, 29, 7, 1, (p) => p.box(0, 0, 42, 40, 1.6, "wood"));
  // The lamp, without power.
  line(ctx, 0.6, COLORS.ink, 13, 0, 13, 17);
  at(ctx, 6, 15, 1, (p) => {
    p.oval(7, 9.8, 1.7, 1.7, "cage");
    p.shape([[4, 1], [10, 1], [14, 9], [0, 9]], "cushion");
  });
  at(ctx, 78, 30, 1, (p) => {
    p.box(0, 10, 18, 2, 0.6, "woodLight");
    p.box(2, 2, 2.6, 8, 0.4, "cloth");
    p.box(4.8, 3.2, 2.4, 6.8, 0.4, "sofa");
    for (const [turn, x] of [[-0.9, 11.6], [0, 13.5], [0.9, 15.4]]) p.oval(x, 2.8, 1.3, 3, "leaf", { turn });
    p.box(11, 5.4, 5, 4.6, 1, "pot");
  });
  // The rug, then the bed with the sleepwalker, before the walk.
  oval(ctx, 44, 143, 35, 5, COLORS.cloth);
  oval(ctx, 44, 143, 30, 3.9, COLORS.cream);
  oval(ctx, 44, 143, 28, 3.5, COLORS.cloth);
  at(ctx, 5, 103, 1.3, (p) => {
    p.box(36, 10, 3.2, 18, 1.2, "wood");
    p.box(2, 20, 35, 5, 1, "wood");
    p.box(2.4, 15, 34.4, 6, 1.6, "cream");
    p.box(0, 2, 3.4, 26, 1.4, "wood");
    p.box(3.8, 11, 10, 5.4, 2.2, "cream");
    p.shape([[6, 7.2], [1.6, 10.8], [8, 12.6]], "cap");
    p.oval(1.9, 11.4, 1.1, 1.1, "cream");
    p.oval(10, 10.6, 3.6, 3.3, "skin");
    for (const x of [9, 11.8]) p.eye(x, 10.2, 0.8, false);
    p.shape([[6.8, 9.2], [8, 7.2], [11.6, 7.3], [13, 8.8]], "cap");
    p.box(13, 9.4, 23.6, 11.6, 3, "blanket");
    p.dots(15, 10, 20, 10);
    p.box(12.4, 9.2, 4, 11.8, 1.6, "cream");
  });
  at(ctx, 72, 121, 1.05, (p) => {
    for (const x of [1.6, 14.4]) p.box(x, 3, 2, 16, 0.6, "wood");
    p.box(1.6, 4, 14.8, 7, 1, "woodLight");
    p.oval(9, 7.6, 0.8, 0.8, "brass");
    p.box(0, 1.4, 18, 3, 1, "woodTop");
  });
  ctx.save();
  ctx.translate(31, 132.5);
  ctx.scale(1.35, 1.35);
  drawItem(ctx, { id: 0, kind: "dog", col: 0, row: 0, w: 2, h: 1 }, false, 0, 0);
  ctx.restore();
}

function drawWindow(ctx: Ctx) {
  const { x, y, w, h } = GLASS;
  fill(ctx, COLORS.night, 1, x, y, w, h);
  fill(ctx, COLORS.bedEdge, 0.28, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (const [sx, sy, r] of [[41, 24, 0.4], [46, 13, 0.35], [55, 37, 0.4], [44, 35, 0.45], [53, 12, 0.4], [59, 33, 0.35]])
    oval(ctx, sx, sy, r, r, COLORS.cream);
  const moon = { x: 56.5, y: 19, r: 5 };
  glow(ctx, moon, moon.r * 3.2, 0.3);
  oval(ctx, moon.x, moon.y, moon.r, moon.r, COLORS.cream);
  ctx.globalAlpha = 0.18;
  oval(ctx, moon.x - 1.6, moon.y - 1.1, 1.3, 1.3, COLORS.ink);
  oval(ctx, moon.x + 1.8, moon.y + 1.6, 0.9, 0.9, COLORS.ink);
  ctx.globalAlpha = 1;
  ctx.restore();
  line(ctx, 1.6, lineColor("wood"), 50, 10, 50, 44);
  line(ctx, 1.6, lineColor("wood"), 32, 27, 68, 27);

  for (const side of [1, -1]) {
    ctx.save();
    if (side < 0) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    }
    const curtain: [number, number][] = [[0, 0], [14, 0], [11, 20], [6, 32], [7, 45], [0, 45]];
    at(ctx, 24, 4, 1, (p) => p.shape(curtain, "cloth"));
    // As dark as the rest of the room, but not the glass beside it.
    ctx.globalAlpha = SCENE.curtainDark;
    ctx.fillStyle = COLORS.night;
    ctx.beginPath();
    for (const [cx, cy] of curtain) ctx.lineTo(24 + cx, 4 + cy);
    ctx.fill();
    ctx.restore();
  }
  line(ctx, 1.4, COLORS.wood, 20, 4, 80, 4);
  // Moonlight on the wall.
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = COLORS.cream;
  ctx.beginPath();
  for (const [mx, my] of [[33, 45], [67, 45], [84, FLOOR], [28, FLOOR]]) ctx.lineTo(mx, my);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawSnore(ctx: Ctx) {
  ctx.fillStyle = COLORS.cream;
  ctx.textAlign = "center";
  for (const [x, y, size, alpha] of [[26, 112, 3.6, 0.9], [30, 108, 4.6, 0.75], [35, 103, 5.8, 0.6]]) {
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.fillText("z", x, y);
  }
  ctx.globalAlpha = 1;
}
