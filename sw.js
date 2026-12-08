/* FormaLab — offline podrška (service worker) */
const CACHE = "formalab-v2";
const SHELL = ["./", "./index.html", "./manifest.json", "./icon.svg"];
/* Keširamo samo biblioteke sa CDN-a. Firebase podaci i API odgovori idu direktno na mrežu. */
/* Keširamo tačno ove CDN-ove (biblioteke, skripte i fontovi). Firebase API i serverske funkcije se ne keširaju. */
const TRUSTED_HOSTS = /^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com)$/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const ours = url.origin === self.location.origin;
  if (!ours && !TRUSTED_HOSTS.test(url.host)) return; // Firebase i ostalo idu direktno na mrežu
  if (ours && url.pathname.startsWith("/api/")) return; // serverske funkcije se nikad ne keširaju

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res && (res.status === 200 || res.type === "opaque")) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") {
        const index = await cache.match("./index.html");
        if (index) return index;
      }
      throw err;
    }
  })());
});
