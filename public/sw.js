/* CDWF Outreach service worker.
   Caches only the public shell. It does not cache confidential pages,
   authenticated API responses, or resident information. */
const SHELL_CACHE = "cdwf-shell-v1";
const SHELL = ["/", "/offline.html", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        SHELL.map(async (path) => {
          try {
            const response = await fetch(path, { cache: "no-store" });
            if (response.ok) await cache.put(path, response);
          } catch {
            /* The shell can be fetched on the next visit. */
          }
        }),
      );
    })(),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/households")) return;
  if (url.pathname.startsWith("/visits")) return;
  if (url.pathname.startsWith("/follow-ups")) return;
  if (url.pathname.startsWith("/submissions")) return;
  if (url.pathname.startsWith("/admin")) return;
  if (url.pathname.startsWith("/review")) return;
  if (url.pathname.startsWith("/dashboard")) return;
  if (url.pathname.startsWith("/reports")) return;
  if (url.pathname.startsWith("/assigned")) return;
  if (url.pathname.startsWith("/home")) return;
  if (url.pathname.startsWith("/auth")) return;
  if (request.headers.get("authorization")) return;
  const shellPath = url.pathname === "/index.html" ? "/" : url.pathname;
  if (!SHELL.includes(shellPath) && !url.pathname.startsWith("/icons/")) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match("/offline.html"))),
  );
});
