import { POPUP_GUARD_MS } from "../core/config";
import { currentStreak, dailyDone } from "../core/daily";
import type { State, Walk } from "../core/game";
import { pickFresh, pickLine, type LineAbout } from "../core/line";
import { replayAt } from "../core/replay";
import { difficulty, type Point } from "../core/room";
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

type Actions = Record<"main" | "share" | "mode" | "mute", () => void>;
export type Info = {
  save: Save;
  /** This is the end of a run that beat the best score. */
  newBest: boolean;
  today: number;
  msToMidnight: number;
  /** Shown on the share button for a moment, such as "Copied". */
  shareNote: string | null;
};

type Words = { title: string; line: string };
const titles: Partial<Record<LineAbout | "over", string[]>> = strings.titles;

/**
 * Chooses the words for each walk once, so they stay the same while the result is open. Lines take
 * turns within a visit. The daily result opens again after a reload, so its words depend only on
 * the walk.
 */
function createWords() {
  const used = new Map<string[], number[]>();
  const chosen = new WeakMap<Walk, Words>();
  return (walk: Walk, candle: Point, daily: boolean, over: boolean): Words => {
    const known = chosen.get(walk);
    if (known) return known;
    const { about, pick } = pickLine(walk, candle);
    const choose = (lines: string[]) => {
      const next = pickFresh(daily ? [] : (used.get(lines) ?? []), lines.length, pick);
      if (!daily) used.set(lines, next.used);
      return lines[next.index];
    };
    const titlesFor = titles[over ? "over" : about];
    const words = {
      title: titlesFor ? choose(titlesFor) : "",
      line: choose(strings.lines[about]),
    };
    chosen.set(walk, words);
    return words;
  };
}

/** Fills in the text and buttons around the canvas. */
export function createPanel(actions: Actions) {
  const app = find("app");
  const level = find("level");
  const lives = find("lives");
  const score = find("score");
  const bar = find("bar");
  const barFill = find("bar-fill");
  const card = find("card");
  const success = find("success");
  const headline = find("headline");
  const runStats = find("run-stats");
  const roomsValue = find("rooms-value");
  const bestValue = find("best-value");
  setText(find("rooms-label"), strings.roomsFinished);
  const bestLabel = find("best-label");
  const details = find("details");
  const countdown = find("countdown");
  const note = find("note");
  const main = find<HTMLButtonElement>("button");
  const share = find<HTMLButtonElement>("share");
  const shareDaily = find<HTMLButtonElement>("share-daily");
  const shareDailyNote = find("share-daily-note");
  const mode = find<HTMLButtonElement>("mode");
  const mute = find<HTMLButtonElement>("mute");
  setText(find("title"), strings.title);
  document.title = strings.title;
  find("room").setAttribute("aria-label", strings.room);
  bar.setAttribute("aria-label", strings.timeLeft);
  main.addEventListener("click", actions.main);
  share.addEventListener("click", actions.share);
  shareDaily.addEventListener("click", actions.share);
  mode.addEventListener("click", actions.mode);
  mute.addEventListener("click", actions.mute);
  const wordsFor = createWords();
  let first = true;
  /** When the pop-up opened or changed screens, or null while it is closed. */
  let openedAt: number | null = null;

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

    const popup = s.phase === "result" || s.phase === "ready";
    if (popup !== (openedAt !== null) || (popup && phaseChanged)) {
      openedAt = popup ? now : null;
      card.classList.toggle("popup", popup);
      if (s.phase === "result") {
        card.setAttribute("role", "dialog");
        card.setAttribute("aria-labelledby", "headline");
      } else {
        card.removeAttribute("role");
        card.removeAttribute("aria-labelledby");
      }
    }
    card.classList.toggle("guarded", openedAt !== null && now < openedAt + POPUP_GUARD_MS);
    const over = s.phase === "result" && !s.daily && s.lives === 0;
    card.classList.toggle("over", over);
    setHidden(runStats, !over);
    if (over) {
      setText(roomsValue, String(s.score));
      setText(bestValue, String(save.best));
      setText(bestLabel, info.newBest ? strings.newBest : strings.best);
      bestLabel.classList.toggle("new", info.newBest);
    }
    const words = s.phase === "result" ? wordsFor(s.walk, s.room.candle, s.daily !== null, over) : null;
    setText(success, words?.title ?? "");
    setHidden(success, !words?.title);

    const dailyOver = s.phase === "result" && s.daily !== null;
    const newDay = dailyOver && !dailyDone(save, today);
    setText(headline, words?.line ?? strings.bumpCount(bumps));
    setText(details, detailsFor(s));
    setHidden(countdown, !dailyOver);
    if (dailyOver)
      setText(
        countdown,
        newDay ? strings.dailyWaiting : strings.nextDaily(clockTime(info.msToMidnight)),
      );

    setLabel(main, mainLabel(s, newDay ? today : null));
    setLabel(share, dailyOver ? (info.shareNote ?? strings.share) : null);
    setText(note, info.shareNote ?? "");
    const played = dailyDone(save, today);
    setLabel(mode, modeLabel(s, today, newDay, played));

    // The daily result stays within reach while it is today's.
    const canShareDaily = s.phase === "ready" && !s.daily && played;
    setHidden(shareDaily, !canShareDaily);
    if (canShareDaily) {
      const label = strings.shareDaily(save.daily!.day);
      if (shareDaily.getAttribute("aria-label") !== label) shareDaily.setAttribute("aria-label", label);
      setText(shareDailyNote, info.shareNote ?? "");
    }

    // Buttons are hidden during the walk, which drops keyboard focus. Put it back afterwards.
    const lost = !(document.activeElement instanceof HTMLButtonElement) || document.activeElement.hidden;
    if (!first && lost && (phaseChanged || s.phase === "result"))
      [main, share].find((b) => !b.hidden)?.focus({ preventScroll: true });
    first = false;
  };
}

function detailsFor(s: State): string {
  if (s.phase === "ready") {
    if (s.daily) return s.daily.leaves > 0 ? strings.lastTry : strings.dailyHelp;
    return s.level === 1 ? strings.help : "";
  }
  if (s.phase !== "result") return "";
  const { end, bumps } = s.walk;
  const reason = strings.end[end];
  if (s.daily) return (reason + strings.bumpTotal(bumps.length)).trim();
  if (s.lives === 0) return reason.trim();
  const clean = end === "candle" && bumps.length === 0;
  return clean ? "" : reason + strings.bumpsLeft(s.lives);
}

function mainLabel(s: State, newDay: number | null): string | null {
  if (s.phase === "ready") return strings.lightsOn;
  if (s.phase !== "result") return null;
  if (s.daily) return newDay === null ? null : strings.daily(newDay);
  if (s.lives === 0) return strings.newRun;
  return s.walk.end === "candle" ? strings.nextRoom : strings.tryAgain;
}

/** The button that switches between endless and the daily room. */
function modeLabel(s: State, today: number, newDay: boolean, played: boolean): string | null {
  if (s.daily)
    return s.phase === "ready" || (s.phase === "result" && !newDay) ? strings.playEndless : null;
  return s.phase === "ready" && today >= 1 && !played ? strings.daily(today) : null;
}

function clockTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map((n) => String(Math.floor(n)).padStart(2, "0"))
    .join(":");
}
