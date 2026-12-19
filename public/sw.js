// Service Worker PWA Multi-Socio — Corporación G.S. S.A.C.
// Política obligatoria (RF-066, RF-067, RNF-029, MQ-14):
// - Activos estáticos /_next/static/* -> Cache-First solo en producción (nunca en localhost dev)
// - Todos los endpoints /api/* y datos financieros -> Network-Only estricto (NUNCA cachear)
// - Navegación sin red -> pantalla /offline
// - Mensaje PURGE_CACHES (logout o suspensión) -> borra todos los cachés del origen

const SW_VERSION = "gs-pwa-v2";
const STATIC_CACHE = `${SW_VERSION}-static`;
const OFFLINE_URL = "/offline";
const IS_LOCAL_DEV =
  self.location.hostname === "localhost" ||
  self.location.hostname === "127.0.0.1" ||
  self.location.hostname.endsWith(".localhost");

self.addEventListener("install", (event) => {
  event.waitUntil(
    (IS_LOCAL_DEV
      ? Promise.resolve()
      : caches.open(STATIC_CACHE).then((cache) => cache.addAll([OFFLINE_URL]))
    ).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => IS_LOCAL_DEV || !k.startsWith(SW_VERSION))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "PURGE_CACHES") {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Regla estricta RNF-029: jamás cachear mutaciones ni endpoints /api/*
  if (request.method !== "GET" || url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request));
    return;
  }

  // En desarrollo local (Turbopack) nunca interceptar ni cachear chunks
  if (IS_LOCAL_DEV) {
    return;
  }

  // Activos estáticos inmutables en producción -> Cache-First
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Navegación HTML -> Network-First con fallback seguro a /offline (sin cachear páginas financieras)
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL).then((r) => r || Response.error())),
    );
  }
});
