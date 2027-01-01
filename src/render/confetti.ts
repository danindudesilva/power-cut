// Paper falling over the pop-up when a run ends with a new best score.
import { CONFETTI_FADE_MS, CONFETTI_MS, CONFETTI_PIECES, MAX_PIXEL_RATIO } from "../core/config";
import { COLORS, CONFETTI } from "./theme";

/** The same scatter every time: a number from 0 to 1 for each piece and use. */
const scatter = (piece: number, use: number) => {
  const v = Math.sin(piece * 127.1 + use * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Call every frame. It starts when `on` becomes true, and stops by itself or when `on` ends. */
export function createConfetti(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  let startedAt: number | null = null;
  return (on: boolean, now: number) => {
    if (!on) startedAt = null;
    else startedAt ??= now;
    const ms = startedAt === null ? Infinity : now - startedAt;
    const over = ms >= CONFETTI_MS;
    if (canvas.hidden !== over) canvas.hidden = over;
    if (over) return;

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const width = window.innerWidth;
    const height = window.innerHeight;
    // Setting the size also clears the last frame.
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);
    ctx.globalAlpha = Math.min((CONFETTI_MS - ms) / CONFETTI_FADE_MS, 1);
    for (let i = 0; i < CONFETTI_PIECES; i++) drawPiece(ctx, i, ms / 1000, width, height);
  };
}

/** Thrown up from the pop-up, slowed by the air, then drifting down. `t` is in seconds. */
function drawPiece(ctx: CanvasRenderingContext2D, i: number, t: number, width: number, height: number) {
  const { colors, size, drag, fall, throwUp } = CONFETTI;
  const slowed = (1 - Math.exp(-drag * t)) / drag;
  const across = (scatter(i, 1) - 0.5) * 2 * Math.min(width, 520) * 1.1;
  const up = throwUp * (0.45 + 0.55 * scatter(i, 2));
  const falling = fall * (0.7 + 0.6 * scatter(i, 3));
  const x = width / 2 + across * slowed + Math.sin(t * 3 + i) * 6;
  const y = height * 0.36 - (up + falling) * slowed + falling * t;
  const side = size * (0.7 + 0.6 * scatter(i, 4));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(scatter(i, 5) * 6 + t * (scatter(i, 6) - 0.5) * 7);
  // Turning in the air makes a piece look narrower.
  ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 2.5 + i)));
  ctx.fillStyle = COLORS[colors[i % colors.length]];
  ctx.fillRect(-side / 2, -side / 3, side, side * 0.66);
  ctx.restore();
}
