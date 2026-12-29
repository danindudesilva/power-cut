// Furniture seen from above. Each piece is drawn in its natural direction, wider than tall, from its
// top left corner, and fills its cells to 1 unit from the edge, which is what the walker bumps into.
import { CELL, type Item, type Kind } from "../core/room";
import type { Pen } from "./pen";
import type { Ctx } from "./shapes";
import { stamp } from "./sprite";

const DRAW: Record<Kind, (p: Pen) => void> = { table, sofa, cupboard, bicycle, dog, chair, plant, fan, bucket };

/** `hit` is true from the moment the figure bumps into it. That wakes it up. */
export function drawItem(ctx: Ctx, item: Item, hit: boolean, wobble: number, fade: number) {
  const box = { x: item.col * CELL, y: item.row * CELL, w: item.w * CELL, h: item.h * CELL };
  stamp(ctx, item.kind, box, DRAW[item.kind], {
    turned: item.h > item.w,
    awake: hit,
    swing: wobble,
    flash: fade,
  });
}

/** Half the longest side, for sizing the wobble. */
export const itemReach = (item: Item) => (Math.max(item.w, item.h) * CELL) / 2;

function table(p: Pen) {
  p.box(1.4, 1.4, 27.2, 17.2, 4, "wood");
  p.box(4, 4, 22, 12, 3, "cloth");
  p.dots(4, 4, 22, 12);
  p.oval(8.6, 10, 3.5, 3.5, "cream");
  p.oval(8.6, 10, 1.9, 1.9, "food");
  p.oval(22.4, 7.4, 2, 2, "cream");
  p.oval(22.4, 7.4, 1.1, 1.1, "tea");
  p.face(15.8, 10.4, 2.7);
}

function sofa(p: Pen) {
  p.box(1.4, 1.4, 37.2, 17, 3, "sofa");
  for (const x of [7, 19.8]) p.box(x, 6.6, 13.2, 10.6, 2, "sofaLight");
  for (const x of [1.2, 32.6]) p.box(x, 3.6, 6.2, 15.2, 2.6, "sofa");
  p.box(26.4, 8, 5.4, 5.4, 1.2, "cushion");
  p.face(18.4, 12, 3);
}

function cupboard(p: Pen) {
  p.box(1.4, 6, 17.2, 12.6, 1.2, "wood");
  for (const x of [3, 10.3]) p.box(x, 7.6, 6.7, 9.4, 0.7, "woodLight");
  // Books and a vase on top.
  p.box(1.2, 1.4, 17.6, 6, 1.4, "woodTop");
  p.box(3.4, 2.4, 6.4, 3.6, 0.8, "case");
  for (const x of [5.6, 7.6]) p.detail([[x, 2.4], [x, 6]], 0.6);
  p.oval(14.4, 4.2, 1.9, 1.9, "vase");
  for (const x of [8.7, 11.3]) p.oval(x, 12.6, 0.6, 0.6, "brass");
  p.face(10, 11.4, 2.9, 6.6);
}

function bicycle(p: Pen) {
  for (const x of [5.8, 24.2]) p.wheel(x, 5.3, 3.6);
  p.bar([[5.8, 5.3], [13, 6.6], [20, 2.9], [11, 2.8], [5.8, 5.3]], 1.1, "bike");
  p.bar([[13, 6.6], [10.7, 1.7]], 1.1, "bike");
  p.bar([[24.2, 5.3], [20, 2.9], [19.5, 1.5], [21.6, 1.3]], 1.1, "bike");
  p.oval(10.6, 1.6, 2, 0.7, "tyre");
  p.oval(13, 6.6, 1.2, 1.2, "brass");
}

function dog(p: Pen) {
  p.bar([[3.6, 5.6], [1.8, 4.4], [1.9, 2.6]], 1.5, "fur");
  for (const x of [5.2, 12]) p.oval(x, 8.2, 1.9, 0.9, "fur");
  p.oval(8.6, 5.5, 6.1, 3, "fur");
  p.oval(7.6, 4.6, 2.3, 1.5, "furDark", { outline: false });
  p.oval(15.2, 5, 3.2, 3, "fur");
  p.oval(17.3, 6.3, 1.6, 1.3, "cream");
  p.oval(13.2, 4, 1.2, 2.2, "furDark");
  p.oval(18.2, 5.7, 0.65, 0.55, "tyre");
  p.eye(15.6, 4.6, 1);
}

function chair(p: Pen) {
  p.box(2, 2.6, 6, 6, 1.3, "wood");
  p.box(2.9, 4.1, 4.2, 3.6, 1, "cushion");
  p.box(1.4, 1.3, 7.2, 2.3, 1.1, "woodTop");
  p.smallFace(5, 6, 1);
}

function plant(p: Pen) {
  p.box(1.4, 1.4, 17.2, 17.2, 3.4, "pot");
  p.box(3.2, 3.2, 13.6, 13.6, 2.4, "soil");
  for (let i = 0; i < 8; i++) {
    const turn = (i * Math.PI) / 4 + 0.2;
    const [x, y] = [10 + Math.cos(turn) * 4.6, 10 + Math.sin(turn) * 4.6];
    p.oval(x, y, 4.1, 2.1, i % 2 ? "leaf" : "leafLight", { turn });
  }
  p.oval(10, 10, 1.8, 1.8, "leafLight");
}

function fan(p: Pen) {
  p.box(1.4, 1.4, 17.2, 17.2, 3.6, "cage");
  p.oval(10, 10, 7.5, 7.5, "cream");
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 - 0.4;
    p.oval(10 + Math.cos(a) * 3.8, 10 + Math.sin(a) * 3.8, 3.4, 1.9, "blade", { turn: a + 0.45 });
  }
  p.oval(10, 10, 1.7, 1.7, "brass");
}

function bucket(p: Pen) {
  p.oval(5, 5, 3.8, 3.8, "bucket");
  p.oval(5, 5, 2.7, 2.7, "water");
  p.bar([[3.6, 4.4], [4.6, 3.8], [5.6, 4.2]], 0.5, "cream");
  // The handle, folded down.
  p.bar([[1.7, 6.1], [2.9, 7.9], [5, 8.6], [7.1, 7.9], [8.3, 6.1]], 0.6, "cage");
}
