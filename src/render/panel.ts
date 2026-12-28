import { currentStreak, dailyDone } from "../core/daily";
import { canShowSolution, type State } from "../core/game";
import { pickLine } from "../core/line";
import { replayAt } from "../core/replay";
import { difficulty } from "../core/room";
import type { Save } from "../core/save";
import { strings } from "../strings";

const find = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

/** Changes the page only when something is different, because this runs every frame. */
function setText(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
}
function setHidden(el: HTMLElement, hidden: boolean) {
  if (el.hidden !== hidden) el.hidden = hidden;
}
function setLabel(button: HTMLButtonElement, label: string | null) {
  setHidden(button, label === null);
  if (label !== null) setText(button, label);
}

type Actions = Record<"main" | "showMe" | "share" | "mode" | "mute", () => void>;
export type Info = {
  save: Save;
  today: number;
  msToMidnight: number;
  /** Shown on the share button for a moment, such as "Copied". */
  shareNote: string | null;
};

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
  const countdown = find("countdown");
  const note = find("note");
  const main = find<HTMLButtonElement>("button");
  const showMe = find<HTMLButtonElement>("show-me");
  const share = find<HTMLButtonElement>("share");
  const mode = find<HTMLButtonElement>("mode");
  const mute = find<HTMLButtonElement>("mute");
  setText(find("title"), strings.title);
  document.title = strings.title;
  find("room").setAttribute("aria-label", strings.room);
  bar.setAttribute("aria-label", strings.timeLeft);
  main.addEventListener("click", actions.main);
  showMe.addEventListener("click", actions.showMe);
  share.addEventListener("click", actions.share);
  mode.addEventListener("click", actions.mode);
  mute.addEventListener("click", actions.mute);
  let first = true;

  return (s: State, now: number, info: Info) => {
    const { save, today } = info;
    const phaseChanged = app.dataset.phase !== s.phase;
    if (phaseChanged) app.dataset.phase = s.phase;

    const { muted } = save.settings;
    if (mute.dataset.muted !== String(muted)) {
      mute.setAttribute("aria-label", muted ? strings.unmute : strings.mute);
      mute.dataset.muted = String(muted);
    }

    setHidden(bar, s.phase !== "viewing");
    if (s.phase === "viewing") {
      const left = 1 - (now - s.since) / difficulty(s.level).viewMs;
      barFill.style.transform = `scaleX(${Math.min(Math.max(left, 0), 1)})`;
    }

    // The reveal must not give away how the walk went before the figure gets there.
    const bumps = s.phase === "reveal" ? replayAt(s.walk.replay, now - s.since).bumps : 0;
    setHidden(score, s.daily !== null);
    if (s.daily) {
      setText(level, strings.daily(s.daily.day));
      if (s.phase === "ready" || s.phase === "result")
        setText(lives, strings.streak(currentStreak(save, s.daily.day)));
    } else {
      const revealing = s.phase === "reveal";
      const reached = revealing && s.walk.end === "candle";
      setText(level, strings.level(s.level));
      setText(lives, strings.lives(revealing ? Math.max(0, s.walk.livesBefore - bumps) : s.lives));
      setText(score, strings.score(reached ? s.score - 1 : s.score));
    }

    const dailyOver = s.phase === "result" && s.daily !== null;
    const newDay = dailyOver && !dailyDone(save, today);
    setText(headline, headlineFor(s, bumps));
    setText(details, detailsFor(s, save));
    setHidden(countdown, !dailyOver);
    if (dailyOver)
      setText(
        countdown,
        newDay ? strings.dailyWaiting : strings.nextDaily(clockTime(info.msToMidnight)),
      );

    setLabel(main, mainLabel(s, newDay ? today : null));
    setLabel(share, dailyOver ? (info.shareNote ?? strings.share) : null);
    setText(note, info.shareNote ?? "");
    const canShow = s.phase === "result" && !s.showSolution && canShowSolution(s.walk);
    setLabel(showMe, canShow && !newDay ? strings.showMe : null);
    setLabel(mode, modeLabel(s, today, newDay));

    // Buttons are hidden during the walk, which drops keyboard focus. Put it back afterwards.
    const lost = !(document.activeElement instanceof HTMLButtonElement) || document.activeElement.hidden;
    if (!first && lost && (phaseChanged || s.phase === "result"))
      [main, share].find((b) => !b.hidden)?.focus({ preventScroll: true });
    first = false;
  };
}

function headlineFor(s: State, bumps: number): string {
  if (s.phase === "reveal") return strings.bumpCount(bumps);
  if (s.phase !== "result") return "";
  const { about, pick } = pickLine(s.walk);
  const lines = strings.lines[about];
  return lines[pick % lines.length];
}

function detailsFor(s: State, save: Save): string {
  if (s.phase === "ready") {
    if (s.daily) return s.daily.leaves > 0 ? strings.lastTry : strings.dailyHelp;
    return s.level === 1 ? strings.help : "";
  }
  if (s.phase !== "result") return "";
  const { end, bumps, ms } = s.walk;
  if (end === "left") return strings.end.left;
  const facts = strings.end[end] + strings.bumps(bumps.length, ms);
  return !s.daily && s.lives === 0 ? `${facts}\n${strings.runOver(s.score, save.best)}` : facts;
}

function mainLabel(s: State, newDay: number | null): string | null {
  if (s.phase === "ready") return strings.lightsOn;
  if (s.phase !== "result") return null;
  if (s.daily) return newDay === null ? null : strings.daily(newDay);
  if (s.lives === 0) return strings.newRun;
  return s.walk.end === "candle" ? strings.nextRoom : strings.tryAgain;
}

/** The button that switches between endless and the daily room. */
function modeLabel(s: State, today: number, newDay: boolean): string | null {
  if (s.daily)
    return s.phase === "ready" || (s.phase === "result" && !newDay) ? strings.playEndless : null;
  return s.phase === "ready" && today >= 1 ? strings.daily(today) : null;
}

function clockTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map((n) => String(Math.floor(n)).padStart(2, "0"))
    .join(":");
}
