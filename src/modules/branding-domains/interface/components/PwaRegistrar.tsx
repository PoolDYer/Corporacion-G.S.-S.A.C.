"use client";

import { useEffect } from "react";

export function PwaServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const hn = window.location.hostname;
    const isLocal = hn === "localhost" || hn === "127.0.0.1" || hn.endsWith(".localhost");

    // En desarrollo local desregistrar cualquier Service Worker previo y purgar cachés obsoletos
    // para impedir que Turbopack sirva chunks antiguos de sesiones previas.
    if (process.env.NODE_ENV !== "production" || isLocal) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
          .catch(() => {});
      }
      return;
    }

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {
        // Registro silencioso en entornos sin HTTPS
      });
  }, []);

  return null;
}
