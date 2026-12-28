// One versioned object in local storage. Only the mute setting for now.
const KEY = "power-cut";
const VERSION = 1;

export function loadMuted(): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return saved?.version === VERSION && saved.settings?.muted === true;
  } catch {
    return false; // Blocked or broken storage: start fresh.
  }
}

export function saveMuted(muted: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, settings: { muted } }));
  } catch {
    // The game works without storage.
  }
}
