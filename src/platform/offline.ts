/** Saves the game on the device, so it opens without a connection after the first visit. */
export function playOffline() {
  if (import.meta.env.PROD && "serviceWorker" in navigator)
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Not allowed here, for example in a private window. The game still works online.
    });
}
