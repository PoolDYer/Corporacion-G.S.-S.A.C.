"use client";

import { motion } from "motion/react";
import { RefreshCw, ShieldAlert, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main
      id="main-content"
      style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}
    >
      <motion.section
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="gs-card"
        style={{
          maxWidth: 480,
          width: "100%",
          padding: "36px 28px",
          textAlign: "center",
          display: "grid",
          gap: 18,
          justifyItems: "center",
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 18,
            background: "var(--status-warning-bg)",
            border: "1px solid var(--status-warning-border)",
            color: "var(--status-warning-ink)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <WifiOff size={30} strokeWidth={1.75} />
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          <h1 style={{ margin: 0, fontSize: 24 }}>Sin conexión a Internet</h1>
          <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
            Por seguridad contable e integridad exacta de stock y caja, ninguna cifra financiera se
            almacena en caché local ni se procesa sin conexión activa.
          </p>
        </div>

        <div className="gs-alert gs-alert-warning" style={{ textAlign: "left", width: "100%" }}>
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span style={{ fontSize: 13 }}>
            <strong>Seguridad de datos en vivo:</strong> verifica tu conexión Wi-Fi o datos móviles
            y reintenta para continuar operando en tiempo real.
          </span>
        </div>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="gs-btn gs-btn-primary"
          style={{ width: "100%" }}
        >
          <RefreshCw size={16} /> Reintentar conexión
        </button>
      </motion.section>
    </main>
  );
}
