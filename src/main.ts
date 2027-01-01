import { MAX_PIXEL_RATIO, SHARE_NOTE_MS } from "./core/config";
import { cues } from "./core/cues";
import { beatBest, dailyDone, dailyPending, endsWithBest, openDaily, record } from "./core/daily";
import { newRun, update, type GameEvent, type State } from "./core/game";
import type { Point } from "./core/room";
import { shareCard, shareText } from "./core/share";
import { countShare, countWalk, visit } from "./core/stats";
import { dayNumber, msToMidnight, wallClock } from "./platform/calendar";
import { now } from "./platform/clock";
import { prefersReducedMotion } from "./platform/motion";
import { playOffline } from "./platform/offline";
import { seedSource } from "./platform/seed";
import { shareResult } from "./platform/share";
import { createSound } from "./platform/sound";
import { loadSave, storeSave } from "./platform/storage";
import { WORLD, draw, isMoving } from "./render/canvas";
import { createConfetti } from "./render/confetti";
import { createPanel } from "./render/panel";
import { makeShareImage } from "./render/shareImage";
import { showStats } from "./render/stats";
import { strings } from "./strings";

function play() {
  const canvas = document.querySelector<HTMLCanvasElement>("#room")!;
  const stage = document.querySelector<HTMLElement>("#stage")!;
  const ctx = canvas.getContext("2d")!;
  const newSeed = seedSource();
  const today = () => dayNumber(wallClock());
  const clockMs = () => wallClock().getTime();

  let save = loadSave();
  const sound = createSound(save.settings.muted);
  let state = newRun(newSeed());
  /** The endless run, while the player is in the daily room. */
  let parked: State | null = null;

  let newBest = false;

  function keep(next: typeof save) {
    if (next === save) return;
    save = next;
    storeSave(save);
  }
  function step(event: GameEvent, t: number) {
    const before = state;
    state = update(before, event, t);
    if (state === before) return;
    const next = record(save, before, state);
    newBest = beatBest(newBest, save, next, state);
    const stats = countWalk(next.stats, before, state, today(), clockMs());
    keep(stats === next.stats ? next : { ...next, stats });
  }
  const send = (event: GameEvent) => step(event, now());
  const arrive = () => keep({ ...save, stats: visit(save.stats, clockMs()) });
  arrive();

  function enterDaily() {
    if (!state.daily) parked = state;
    const opened = openDaily(save, today());
    state = opened.state;
    keep(opened.save);
  }
  // A reload in the middle of today's attempt goes straight back to it.
  if (dailyPending(save, today())) enterDaily();

  // Another tab may have played today's room.
  window.addEventListener("storage", () => {
    save = loadSave();
    sound.setMuted(save.settings.muted);
  });

  /** The image is made as soon as there is a result, because sharing must start right after the tap. */
  let shareable: { from: object; text: string; image: Promise<Blob | null> } | null = null;
  function prepareShare() {
    const inEndless = state.phase === "ready" && !state.daily && dailyDone(save, today());
    const from = inEndless ? save.daily! : state.phase === "result" && state.daily ? state.walk : null;
    if (!from || shareable?.from === from) return;
    const shown = inEndless ? openDaily(save, today()).state : state;
    if (shown.phase !== "result" || !shown.daily) return;
    const card = shareCard(shown.walk, shown.daily.day);
    shareable = {
      from,
      text: shareText(card, location.origin + location.pathname),
      image: makeShareImage(card).catch(() => null),
    };
  }
  let shareNote: { text: string; until: number } | null = null;
  async function share() {
    if (!shareable) return;
    keep({ ...save, stats: countShare(save.stats) });
    const outcome = await shareResult(shareable.text, await shareable.image);
    if (outcome === "copied" || outcome === "failed")
      shareNote = {
        text: outcome === "copied" ? strings.copied : strings.shareFailed,
        until: now() + SHARE_NOTE_MS,
      };
  }

  const showPanel = createPanel({
    main() {
      sound.unlock();
      const starting = state.phase === "ready";
      // Checks the day again: midnight may have passed, or another tab may have played.
      if (state.daily) enterDaily();
      if (!starting) send({ type: "next", seed: newSeed() });
      else if (state.phase === "ready") send({ type: "lightsOn" });
    },
    share: () => void share(),
    mode() {
      if (!state.daily) return enterDaily();
      state = parked ?? newRun(newSeed());
      parked = null;
    },
    mute() {
      const muted = !save.settings.muted;
      sound.setMuted(muted);
      keep({ ...save, settings: { ...save.settings, muted } });
    },
  });

  const confetti = createConfetti(document.querySelector<HTMLCanvasElement>("#confetti")!);
  let painted: { state: State; moving: boolean } | null = null;
  function paint(t: number) {
    draw(ctx, state, t, prefersReducedMotion());
    painted = { state, moving: isMoving(state, t) };
  }

  /** Fits the room into the space it has, keeping its proportions. */
  function resize() {
    const scale = Math.min(stage.clientWidth / WORLD.w, stage.clientHeight / WORLD.h);
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    canvas.style.width = `${WORLD.w * scale}px`;
    stage.style.setProperty("--room-width", canvas.style.width);
    canvas.style.height = `${WORLD.h * scale}px`;
    canvas.width = Math.round(WORLD.w * scale * dpr);
    canvas.height = Math.round(WORLD.h * scale * dpr);
    ctx.setTransform(canvas.width / WORLD.w, 0, 0, canvas.height / WORLD.h, 0, 0);
    // Resizing clears the canvas, so draw again before the browser paints.
    paint(now());
  }
  new ResizeObserver(resize).observe(stage);

  function toWorld(e: PointerEvent): Point {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * WORLD.w,
      y: ((e.clientY - box.top) / box.height) * WORLD.h,
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (state.phase === "reveal") return send({ type: "skip" });
    send({ type: "down", id: e.pointerId, at: toWorld(e) });
    try {
      // Keeps the walk going when the finger slides off the canvas.
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // The finger is already gone, or the browser refused. The walk still works on the canvas.
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    const all = e.getCoalescedEvents?.() ?? [];
    const points = (all.length > 0 ? all : [e]).map(toWorld);
    send({ type: "move", id: e.pointerId, points });
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    canvas.addEventListener(type, (e) => send({ type: "up", id: e.pointerId }));

  // Stops iPhone edge swipes, the magnifier and long-press menus from interrupting a walk.
  canvas.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  // Safari's own pinch event, for when one finger is on the canvas and one is beside it.
  document.addEventListener("gesturestart", (e) => e.preventDefault());

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return arrive();
    send({ type: "hidden", seed: newSeed() });
    // No frames run in the background. Without this the lit room stays in the app switcher, and shows
    // for a moment when the player comes back.
    paint(now());
  });

  let last = { state, t: now() };
  function frame() {
    // First, so that an error in one frame can't stop the game.
    requestAnimationFrame(frame);
    const t = now();
    step({ type: "tick" }, t);
    const best = endsWithBest(state, newBest, save);
    for (const cue of cues(last.state, state, last.t, t, best)) sound.play(cue);
    last = { state, t };
    if (painted?.state !== state || painted.moving) paint(t);
    confetti(best && !prefersReducedMotion(), t);
    prepareShare();
    if (shareNote && t > shareNote.until) shareNote = null;
    const date = wallClock();
    showPanel(state, t, {
      save,
      newBest: best,
      today: dayNumber(date),
      msToMidnight: msToMidnight(date),
      shareNote: shareNote?.text ?? null,
    });
  }
  frame();
}

playOffline();
if (new URLSearchParams(location.search).get("stats") === "1")
  showStats(loadSave(), dayNumber(wallClock()));
else play();
