"use client";

import { motion } from "motion/react";
import { Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";

export default function SuspendedPage() {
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
          maxWidth: 500,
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
            background: "var(--status-danger-bg)",
            border: "1px solid var(--status-danger-border)",
            color: "var(--status-danger-ink)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Lock size={28} strokeWidth={1.75} />
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          <span className="gs-badge gs-badge-danger" style={{ margin: "0 auto" }}>
            Acceso pausado temporalmente
          </span>
          <h1 style={{ margin: 0, fontSize: 25 }}>Espacio temporalmente suspendido</h1>
          <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
            El administrador de la plataforma ha pausado el acceso para este socio y sus
            colaboradores. Todas las sesiones activas fueron cerradas automáticamente.
          </p>
        </div>

        <div className="gs-alert gs-alert-success" style={{ textAlign: "left", width: "100%" }}>
          <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span style={{ fontSize: 13 }}>
            <strong>Tus datos están 100 % intactos:</strong> inventario, ventas, caja, marca blanca
            y balances permanecen resguardados y volverán a estar disponibles en cuanto se reactive
            la cuenta.
          </span>
        </div>

        <Link href="/login" className="gs-btn gs-btn-secondary" style={{ width: "100%" }}>
          Volver a intentar acceso
        </Link>
      </motion.section>
    </main>
  );
}
