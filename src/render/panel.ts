import { canShowSolution, type State } from "../core/game";
import { pickLine } from "../core/line";
import { replayAt } from "../core/replay";
import { difficulty } from "../core/room";
import { strings } from "../strings";

const find = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

type Actions = { main: () => void; showMe: () => void; mute: () => void };

/** Fills in the text and buttons around the canvas. */
export function createPanel(actions: Actions) {
  const app = find("app");
  const level = find("level");
  const lives = find("lives");
  const score = find("score");
  const bar = find("bar");
  const barFill = find("bar-fill");
  const headline = find("headline");
  const details = find("details");
  const button = find<HTMLButtonElement>("button");
  const showMe = find<HTMLButtonElement>("show-me");
  const mute = find<HTMLButtonElement>("mute");
  find("title").textContent = document.title = strings.title;
  find("room").setAttribute("aria-label", strings.room);
  bar.setAttribute("aria-label", strings.timeLeft);
  showMe.textContent = strings.showMe;
  button.addEventListener("click", actions.main);
  showMe.addEventListener("click", actions.showMe);
  mute.addEventListener("click", actions.mute);

  let shown: { s: State; bumps: number; muted: boolean } | null = null;

  return (s: State, now: number, muted: boolean) => {
    if (s.phase === "viewing") {
      const left = 1 - (now - s.since) / difficulty(s.level).viewMs;
      barFill.style.transform = `scaleX(${Math.min(Math.max(left, 0), 1)})`;
    }
    if (shown?.muted !== muted) {
      mute.setAttribute("aria-label", muted ? strings.unmute : strings.mute);
      mute.dataset.muted = String(muted);
    }
    const bumps = s.phase === "reveal" ? replayAt(s.walk.replay, now - s.since).bumps : 0;
    const before = shown;
    shown = { s, bumps, muted };
    if (
      before?.s.phase === s.phase &&
      before.s.room === s.room &&
      before.bumps === bumps &&
      (s.phase !== "result" || before.s === s)
    )
      return;

    app.dataset.phase = s.phase;
    level.textContent = strings.level(s.level);
    // The reveal must not give away how the walk went before the figure gets there.
    const revealing = s.phase === "reveal";
    const reached = revealing && s.walk.end === "candle";
    lives.textContent = strings.lives(
      revealing ? Math.max(0, s.walk.livesBefore - bumps) : s.lives,
    );
    score.textContent = strings.score(reached ? s.score - 1 : s.score);
    bar.hidden = s.phase !== "viewing";
    headline.textContent = headlineFor(s, bumps);
    details.textContent = detailsFor(s);

    const label = buttonFor(s);
    button.hidden = label === null;
    showMe.hidden = !(s.phase === "result" && !s.showSolution && canShowSolution(s.walk));
    if (label === null) return;
    button.textContent = label;
    // The buttons were hidden during the walk, which drops keyboard focus.
    if (before) button.focus({ preventScroll: true });
  };
}

function headlineFor(s: State, bumps: number): string {
  if (s.phase === "reveal") return strings.bumpCount(bumps);
  if (s.phase !== "result") return "";
  const { about, pick } = pickLine(s.walk);
  const lines = strings.lines[about];
  return lines[pick % lines.length];
}

function detailsFor(s: State): string {
  if (s.phase === "ready") return s.level === 1 ? strings.help : "";
  if (s.phase !== "result") return "";
  const { end, bumps, ms } = s.walk;
  const facts = strings.end[end] + strings.bumps(bumps.length, ms);
  return s.lives === 0 ? `${facts}\n${strings.runOver(s.score)}` : facts;
}

function buttonFor(s: State): string | null {
  if (s.phase === "ready") return strings.lightsOn;
  if (s.phase !== "result") return null;
  if (s.lives === 0) return strings.newRun;
  return s.walk.end === "candle" ? strings.nextRoom : strings.tryAgain;
}
