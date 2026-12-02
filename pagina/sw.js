const CACHE = "doc-conv-v1";
const ACTIVOS = [
  "./",
  "./index.html",
  "./app.css",
  "./app.js",
  "./catalogo.json",
  "./manifest.webmanifest",
  "./iconos/favicon-32.png",
  "./iconos/apple-touch-180.png",
  "./iconos/icon-192.png",
  "./iconos/avatar-512.png",
  "./iconos/marca-z-reducida.svg",
  "../plantillas/ec/carta-cese-cobranza-abusiva.md",
  "../motor/parser.mjs",
  "../motor/pdf.mjs",
  "../motor/vendor/pdf-bundle.mjs",
  "../motor/fuentes/CharisSIL-Regular.ttf",
  "../motor/fuentes/CharisSIL-Bold.ttf",
  "../motor/fuentes/Montserrat-Regular.ttf",
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ACTIVOS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  if (ev.request.method !== "GET") return;
  const url = new URL(ev.request.url);
  if (url.origin !== self.location.origin) return;
  ev.respondWith(
    caches.match(ev.request).then((enCache) => {
      if (enCache) return enCache;
      return fetch(ev.request).then((resp) => {
        if (resp && resp.status === 200 && resp.type === "basic") {
          const copia = resp.clone();
          caches.open(CACHE).then((c) => c.put(ev.request, copia));
        }
        return resp;
      });
    })
  );
});
