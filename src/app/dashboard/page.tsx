"use client";

import { useEffect, useState } from "react";

interface ConsolidatedDto {
  readonly from: string;
  readonly to: string;
  readonly negocioComun: { readonly nombre: string; readonly ingresosPen: string; readonly gastosPen: string; readonly gananciaNetaPen: string | null };
  readonly negocioPropio: { readonly nombre: string; readonly ingresosPen: string; readonly gastosPen: string; readonly gananciaNetaPen: string; readonly valorInventarioPen: string };
  readonly consolidado: { readonly ingresosTotalesPen: string; readonly gastosTotalesPen: string; readonly gananciaConsolidadaPen: string | null };
}

function fmtPen(centsStr: string | null): string {
  if (centsStr === null) return "Pendiente costos";
  const val = Number(centsStr) / 100;
  return `S/ ${val.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function SocioDashboardPage() {
  const [tab, setTab] = useState<"CONSOLIDADO" | "COMUN" | "PROPIO">("CONSOLIDADO");
  const [data, setData] = useState<ConsolidatedDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/consolidated")
      .then(async (r) => {
        if (r.status === 401) {
          window.location.href = "/login";
          return;
        }
        const json = (await r.json()) as ConsolidatedDto & { error?: string };
        if (!r.ok) {
          setError(json.error ?? "No se pudo cargar el tablero.");
          return;
        }
        setData(json);
      })
      .catch(() => setError("Sin conexión con el servidor."));
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "PURGE_CACHES" });
    }
    window.location.href = "/login";
  }

  return (
    <main style={{ maxWidth: 1080, margin: "28px auto", padding: "0 20px", display: "grid", gap: 20 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24 }}>Panel de Gestión Multi-Área</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: 14 }}>
            {data ? `Período ${data.from} al ${data.to}` : "Cargando métricas privadas..."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a href="/api/reports/export?format=xlsx-csv" style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--border-line)", background: "var(--surface-card)", color: "var(--text-ink)", textDecoration: "none", fontSize: 14 }}>
            Exportar Excel/CSV
          </a>
          <a href="/api/reports/export?format=pdf-html" style={{ padding: "8px 12px", borderRadius: 8, background: "var(--brand-primary)", color: "var(--brand-on-primary)", textDecoration: "none", fontSize: 14, fontWeight: 600 }}>
            Exportar PDF
          </a>
          <button type="button" onClick={handleLogout} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--border-line)", background: "var(--surface-card)", cursor: "pointer" }}>
            Salir
          </button>
        </div>
      </header>

      <nav aria-label="Selector de área" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {(["CONSOLIDADO", "COMUN", "PROPIO"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            style={{
              padding: "10px 16px",
              borderRadius: 8,
              border: "1px solid var(--border-line)",
              background: tab === t ? "var(--brand-primary)" : "var(--surface-card)",
              color: tab === t ? "var(--brand-on-primary)" : "var(--text-ink)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {t === "CONSOLIDADO"
              ? "Consolidado Individual"
              : t === "COMUN"
                ? (data?.negocioComun.nombre ?? "Negocio Común")
                : (data?.negocioPropio.nombre ?? "Negocio Propio")}
          </button>
        ))}
      </nav>

      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}

      {data && (
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
          <article style={{ background: "var(--surface-card)", padding: 18, borderRadius: 12, border: "1px solid var(--border-line)" }}>
            <small style={{ color: "var(--text-muted)" }}>Ingresos</small>
            <p style={{ margin: "6px 0 0", fontSize: 22, fontWeight: 700 }}>
              {tab === "CONSOLIDADO"
                ? fmtPen(data.consolidado.ingresosTotalesPen)
                : tab === "COMUN"
                  ? fmtPen(data.negocioComun.ingresosPen)
                  : fmtPen(data.negocioPropio.ingresosPen)}
            </p>
          </article>
          <article style={{ background: "var(--surface-card)", padding: 18, borderRadius: 12, border: "1px solid var(--border-line)" }}>
            <small style={{ color: "var(--text-muted)" }}>Gastos</small>
            <p style={{ margin: "6px 0 0", fontSize: 22, fontWeight: 700 }}>
              {tab === "CONSOLIDADO"
                ? fmtPen(data.consolidado.gastosTotalesPen)
                : tab === "COMUN"
                  ? fmtPen(data.negocioComun.gastosPen)
                  : fmtPen(data.negocioPropio.gastosPen)}
            </p>
          </article>
          <article style={{ background: "var(--surface-card)", padding: 18, borderRadius: 12, border: "1px solid var(--border-line)" }}>
            <small style={{ color: "var(--text-muted)" }}>Ganancia Neta</small>
            <p style={{ margin: "6px 0 0", fontSize: 22, fontWeight: 700, color: "var(--brand-primary)" }}>
              {tab === "CONSOLIDADO"
                ? fmtPen(data.consolidado.gananciaConsolidadaPen)
                : tab === "COMUN"
                  ? fmtPen(data.negocioComun.gananciaNetaPen)
                  : fmtPen(data.negocioPropio.gananciaNetaPen)}
            </p>
          </article>
        </section>
      )}
    </main>
  );
}
