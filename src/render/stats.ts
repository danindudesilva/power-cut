import { currentStreak } from "../core/daily";
import type { Save } from "../core/save";
import { strings } from "../strings";

/** The /?stats=1 screen: everything on one screen, ready for a screenshot. */
export function showStats(save: Save, today: number) {
  const { stats } = save;
  const { labels } = strings.stats;
  const rows: [string, string | number][] = [
    [labels.sessions, stats.sessions],
    [labels.days, stats.days],
    [labels.rooms, stats.rooms],
    [labels.firstSessionRooms, stats.firstSessionRooms],
    [labels.runs, stats.runs],
    [labels.shares, stats.shares],
    [labels.best, save.best],
    [labels.streak, currentStreak(save, today)],
    [labels.levels, stats.levels.join(" ") || "-"],
  ];
  const title = document.createElement("h1");
  title.textContent = document.title = strings.stats.title;
  const list = document.createElement("dl");
  for (const [label, value] of rows) {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = String(value);
    list.append(dt, dd);
  }
  const play = document.createElement("a");
  play.href = location.pathname;
  play.textContent = strings.stats.play;
  const app = document.getElementById("app")!;
  app.dataset.phase = "stats";
  app.replaceChildren(title, list, play);
}
