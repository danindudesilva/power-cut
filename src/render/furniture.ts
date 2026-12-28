// Furniture seen from above. Each piece is drawn lying down (longer than tall) around 0, 0,
// and fills its collision box so that what you see is what you bump into.
import { CELL, itemRect, type Item, type Kind } from "../core/room";
import { line, oval, rect, ring, type Ctx } from "./shapes";

const DRAW: Record<Kind, (ctx: Ctx, hit: boolean) => void> = { table, sofa, cupboard, bicycle, dog, chair, plant, fan, bucket };

/** `hit` is true from the moment the figure bumps into it. */
export function drawItem(ctx: Ctx, item: Item, hit: boolean, wobble: number, fade: number) {
  const r = itemRect(item);
  const w = r.right - r.left;
  const h = r.bottom - r.top;
  ctx.save();
  ctx.translate(r.left + w / 2, r.top + h / 2);
  // A soft shadow on the floor shows the exact collision box.
  rect(ctx, -w / 2, -h / 2, w, h, 2, "rgba(8, 11, 28, 0.38)");
  ctx.rotate(wobble);
  if (item.h > item.w) ctx.rotate(Math.PI / 2);
  DRAW[item.kind](ctx, hit);
  if (item.kind === "dog" && !hit) {
    // Snoring. Turned back upright so that it reads as letters.
    const turned = item.h > item.w;
    if (turned) ctx.rotate(-Math.PI / 2);
    const [x, y] = turned ? [-0.5, 1] : [1.6, -1.2];
    snore(ctx, x, y, 1.5);
    snore(ctx, x - 2.6, y - 1.6, 2.2);
    if (turned) ctx.rotate(Math.PI / 2);
  }
  if (fade > 0) {
    const long = Math.max(w, h);
    const short = Math.min(w, h);
    ctx.globalAlpha = fade;
    rect(ctx, -long / 2, -short / 2, long, short, 2, "#fff3d6");
  }
  ctx.restore();
}

function snore(ctx: Ctx, x: number, y: number, size: number) {
  line(ctx, 0.55, "#ffffff", x, y, x + size, y, x, y + size, x + size, y + size);
}

/** Half the longest side, for sizing the wobble. */
export const itemReach = (item: Item) => (Math.max(item.w, item.h) * CELL) / 2;

function table(ctx: Ctx) {
  rect(ctx, -14, -9, 28, 18, 2, "#7a4a26");
  rect(ctx, -13.2, -8.2, 26.4, 16.4, 1.5, "#b57a45");
  for (const y of [-4, 0, 4]) line(ctx, 0.35, "#94602f", -12.5, y, 12.5, y);
  for (const x of [-6.5, 6.5]) {
    oval(ctx, x, 0, 4.2, 4.2, "#f3efe4");
    ring(ctx, x, 0, 2.7, 0.4, "#c9c3b2");
    line(ctx, 0.7, "#dfe3ea", x + 5.4, -2.8, x + 5.4, 2.8);
  }
  oval(ctx, 0, -5, 1.7, 1.7, "#d9534a");
  oval(ctx, 0, -5, 1, 1, "#7d2a24");
}

function sofa(ctx: Ctx) {
  rect(ctx, -19, -9, 38, 18, 3, "#1f6b62");
  for (const x of [-14, -4.6, 4.8]) rect(ctx, x, -3.4, 9.2, 11.4, 1.8, "#4bb3a2");
  rect(ctx, -19, -9, 38, 6, 2.6, "#2c8577");
  rect(ctx, -19, -9, 5.4, 18, 2.6, "#2c8577");
  rect(ctx, 13.6, -9, 5.4, 18, 2.6, "#2c8577");
  ctx.save();
  ctx.translate(9.2, 0.4);
  ctx.rotate(0.3);
  rect(ctx, -3.2, -3.2, 6.4, 6.4, 1.2, "#f2c14e");
  ctx.restore();
}

function cupboard(ctx: Ctx) {
  rect(ctx, -9, -9, 18, 18, 1, "#4a3158");
  rect(ctx, -8.2, -8.2, 16.4, 3, 0.6, "#a584b8");
  for (const x of [-8.2, 0.4]) {
    rect(ctx, x, -4.4, 7.8, 12.6, 0.6, "#8a659e");
    ctx.strokeStyle = "#6a4a7d";
    ctx.lineWidth = 0.6;
    ctx.strokeRect(x + 1.5, -2.9, 4.8, 9.6);
  }
  for (const x of [-1.6, 1.6]) oval(ctx, x, 2, 0.9, 0.9, "#ffd27a");
}

function bicycle(ctx: Ctx) {
  for (const x of [-10, 10]) {
    ring(ctx, x, 0, 3.5, 1, "#0f1428");
    ring(ctx, x, 0, 2.8, 0.4, "#c8d0e6");
    for (let a = 0; a < 3; a++) {
      const dx = Math.cos((a * Math.PI) / 3) * 2.8;
      const dy = Math.sin((a * Math.PI) / 3) * 2.8;
      line(ctx, 0.25, "#aab4d0", x - dx, -dy, x + dx, dy);
    }
  }
  const red = "#ff5d73";
  line(ctx, 1.2, red, -10, 0, -4.5, -2.4, 5.5, -2.4, -1, 2.4, -4.5, -2.4);
  line(ctx, 1.2, red, -10, 0, -1, 2.4);
  line(ctx, 1.2, red, 10, 0, 5.2, -3.2);
  line(ctx, 1.6, "#f4f1e8", -6.4, -3.2, -2.8, -3.2);
  line(ctx, 1.1, "#f4f1e8", 5.2, -3.2, 7.4, -3.4);
  oval(ctx, -1, 2.4, 1.2, 1.2, "#f4f1e8");
}

function dog(ctx: Ctx, awake: boolean) {
  const fur = "#e0a458";
  const dark = "#8a5426";
  // Tail, legs tucked in, body, then the head resting on its side.
  line(ctx, 1.7, dark, -6.5, 0.5, -8, -0.8, -7.7, -2.6);
  line(ctx, 1.7, "#c98b41", -4, 2.6, -1.4, 3.1);
  line(ctx, 1.7, "#c98b41", 1.2, 2.8, 3.8, 3.1);
  oval(ctx, -2, 0, 5.8, 3.4, fur);
  oval(ctx, -3.6, -0.9, 2.3, 1.5, dark, 0.2);
  oval(ctx, 5, 0.1, 3.3, 3, fur);
  oval(ctx, 7.5, 0.5, 1.5, 1.6, "#f6dcb0");
  oval(ctx, 8.5, 0.4, 0.6, 0.8, "#2a1a12");
  oval(ctx, 3.6, -2.3, 1.9, 1.1, dark, -0.5);
  oval(ctx, 3.6, 2.5, 1.9, 1.1, dark, 0.5);
  if (awake) {
    for (const y of [-1.35, 1.55]) {
      oval(ctx, 5.6, y, 1.15, 1.15, "#ffffff");
      oval(ctx, 5.9, y, 0.55, 0.55, "#2a1a12");
    }
    return;
  }
  ctx.strokeStyle = "#2a1a12";
  ctx.lineWidth = 0.5;
  for (const y of [-1.35, 1.55]) {
    ctx.beginPath();
    ctx.arc(5.2, y, 0.75, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  }
}

function chair(ctx: Ctx) {
  // Tipped back a little, so the slatted back and the legs show.
  const wood = "#f0a24e";
  for (const x of [-3.3, 3.3]) line(ctx, 1.1, wood, x, -3.4, x, 3.4);
  for (const y of [-3.4, -1.7]) line(ctx, 1, wood, -3.3, y, 3.3, y);
  rect(ctx, -3.9, -0.4, 7.8, 2.6, 0.8, "#ffc681");
  line(ctx, 0.5, "#b86f28", -3.4, 2, 3.4, 2);
}

function plant(ctx: Ctx) {
  // A square pot, so that the corners are filled too.
  rect(ctx, -9, -9, 18, 18, 2.5, "#a84f2c");
  rect(ctx, -7.4, -7.4, 14.8, 14.8, 1.8, "#4a2c20");
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const x = Math.cos(a);
    const y = Math.sin(a);
    oval(ctx, x * 5, y * 5, 3.9, 1.7, i % 2 ? "#4fb35a" : "#7ed07a", a);
    line(ctx, 0.5, "#2c7a3b", x * 1.5, y * 1.5, x * 7.6, y * 7.6);
  }
  oval(ctx, 0, 0, 1.6, 1.6, "#2c7a3b");
}

function fan(ctx: Ctx) {
  // A box fan: square housing, round grille.
  rect(ctx, -9, -9, 18, 18, 2.5, "#8fa6c2");
  oval(ctx, 0, 0, 8, 8, "#33415f");
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 - 0.5;
    oval(ctx, Math.cos(a) * 3.9, Math.sin(a) * 3.9, 3.6, 2, "#eaf4ff", a + 0.45);
  }
  for (const r of [3.4, 5.7]) ring(ctx, 0, 0, r, 0.35, "#8fa6c2");
  ring(ctx, 0, 0, 8, 0.8, "#dce7f3");
  oval(ctx, 0, 0, 1.8, 1.8, "#ff8a5c");
}

function bucket(ctx: Ctx) {
  oval(ctx, 0, 0, 3.9, 3.9, "#2f62c9");
  oval(ctx, 0, 0, 3.1, 3.1, "#173a80");
  oval(ctx, 0, 0.3, 2.7, 2.6, "#7fd4f5");
  line(ctx, 0.5, "#e2f7ff", -1.5, -0.4, -0.4, -0.8);
  line(ctx, 0.5, "#e2f7ff", 0.1, 1.2, 1.3, 0.9);
  // The handle lies across the rim.
  ctx.strokeStyle = "#f4f1e8";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.6, 2.6, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
}
