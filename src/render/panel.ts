import type { State } from "../core/game";
import { difficulty } from "../core/room";
import { strings } from "../strings";

const find = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

/** Fills in the text and button around the canvas. */
export function createPanel(onButton: () => void) {
  const app = find("app");
  const level = find("level");
  const lives = find("lives");
  const score = find("score");
  const bar = find("bar");
  const barFill = find("bar-fill");
  const message = find("message");
  const button = find<HTMLButtonElement>("button");
  find("title").textContent = document.title = strings.title;
  find("room").setAttribute("aria-label", strings.room);
  bar.setAttribute("aria-label", strings.timeLeft);
  button.addEventListener("click", onButton);

  let shown: State | null = null;

  return (s: State, now: number) => {
    if (s.phase === "viewing") {
      const left = 1 - (now - s.since) / difficulty(s.level).viewMs;
      barFill.style.transform = `scaleX(${Math.min(Math.max(left, 0), 1)})`;
    }
    if (shown?.phase === s.phase && shown.room === s.room) return;
    const first = shown === null;
    shown = s;

    app.dataset.phase = s.phase;
    level.textContent = strings.level(s.level);
    lives.textContent = strings.lives(s.lives);
    score.textContent = strings.score(s.score);
    bar.hidden = s.phase !== "viewing";
    message.textContent = messageFor(s);

    const label = buttonFor(s);
    button.hidden = label === null;
    if (label === null) return;
    button.textContent = label;
    // The button was hidden during the walk, which drops keyboard focus.
    if (!first) button.focus({ preventScroll: true });
  };
}

function messageFor(s: State): string {
  if (s.phase === "ready") return s.level === 1 ? strings.help : "";
  if (s.phase !== "result") return "";
  const { end, bumps, ms } = s.walk;
  const lines = [strings.end[end], strings.bumps(bumps.length, ms)];
  if (s.lives === 0) lines.push(strings.runOver(s.score));
  return lines.join("\n");
}

function buttonFor(s: State): string | null {
  if (s.phase === "ready") return strings.lightsOn;
  if (s.phase !== "result") return null;
  if (s.lives === 0) return strings.newRun;
  return s.walk.end === "candle" ? strings.nextRoom : strings.tryAgain;
}
