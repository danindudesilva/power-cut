// Built into sw.js by vite.config.ts, which fills in the version and the list of files.
const PREFIX = "power-cut-";
const CACHE = PREFIX + "__VERSION__";
const FILES = __FILES__;
/** On a bad connection, start from the saved copy instead of waiting. */
const PATIENCE_MS = 3000;

self.addEventListener("install", (event) => {
  const fresh = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(fresh)));
});

// A new version waits until the old one's pages are closed, so files never go missing under a game.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(request.mode === "navigate" ? page(request) : file(request));
});

async function file(request) {
  const cache = await caches.open(CACHE);
  // Some servers send "Vary: Origin", which would make the saved copy look like a different file.
  return (await cache.match(request, { ignoreVary: true })) ?? fetch(request);
}

async function page(request) {
  const saved = await (await caches.open(CACHE)).match("./index.html", {
    ignoreVary: true,
  });
  if (!saved) return fetch(request);
  const online = fetch(request).then((response) => (response.ok ? response : saved));
  const patience = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS, saved));
  return Promise.race([online, patience]).catch(() => saved);
}
