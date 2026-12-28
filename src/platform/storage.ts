import { parseSave, type Save } from "../core/save";

const KEY = "power-cut";

export function loadSave(): Save {
  try {
    return parseSave(localStorage.getItem(KEY));
  } catch {
    return parseSave(null); // Storage is blocked. Play without it.
  }
}

export function storeSave(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Blocked or full. The game carries on from memory.
  }
}
