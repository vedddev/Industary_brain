// Keeps the app's own files so it opens quickly and without a connection.
// Never stored: anything under /api, so no documents, questions, answers or keys.
const PAGE = "iib-page";
const FILES = "iib-files";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGE).then((cache) => cache.add(new Request("/", { cache: "reload" }))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/** The page itself: always the newest one when online. A new page means a new release, so old files go. */
async function page(request) {
  const cache = await caches.open(PAGE);
  try {
    const fresh = await fetch(request);
    if (!fresh.ok || !fresh.headers.get("content-type")?.includes("text/html")) return fresh;
    const [now, before] = await Promise.all([fresh.clone().text(), cache.match("/").then((old) => old?.text())]);
    if (now !== before) {
      if (before) await caches.delete(FILES);
      await cache.put("/", fresh.clone());
    }
    return fresh;
  } catch {
    return (await cache.match("/")) ?? Response.error();
  }
}

/** Files under /assets have their content in their name, so a stored copy is never out of date. */
async function file(request) {
  const cache = await caches.open(FILES);
  const stored = await cache.match(request);
  if (stored) return stored;
  const fresh = await fetch(request);
  if (fresh.ok) await cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api")) return;
  if (request.mode === "navigate") event.respondWith(page(request));
  else if (url.pathname.startsWith("/assets/")) event.respondWith(file(request));
});
