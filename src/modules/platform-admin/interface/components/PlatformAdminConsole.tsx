"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { PlatformAdminUser, SocioSummary } from "../../domain/entities/socio";

interface HealthInfo {
  readonly dbOk: boolean;
  readonly totalSocios: number;
  readonly activeSocios: number;
}

export function PlatformAdminConsole() {
  const [admin, setAdmin] = useState<PlatformAdminUser | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [socios, setSocios] = useState<SocioSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [oneTimeSecret, setOneTimeSecret] = useState<{ label: string; email: string; password: string } | null>(null);

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Create socio form
  const [nombreComercial, setNombreComercial] = useState("");
  const [slug, setSlug] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");

  async function refreshSession() {
    setLoading(true);
    setError(null);
    try {
      const meRes = await fetch("/api/platform-admin/me");
      if (!meRes.ok) {
        setAdmin(null);
        return;
      }
      const meData = (await meRes.json()) as { admin: PlatformAdminUser; health: HealthInfo };
      setAdmin(meData.admin);
      setHealth(meData.health);

      const listRes = await fetch("/api/platform-admin/socios");
      if (listRes.ok) {
        const listData = (await listRes.json()) as { socios: SocioSummary[] };
        setSocios(listData.socios);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshSession();
  }, []);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/platform-admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "No se pudo iniciar sesión.");
      return;
    }
    setPassword("");
    await refreshSession();
  }

  async function handleLogout() {
    await fetch("/api/platform-admin/logout", { method: "POST" });
    setAdmin(null);
    setSocios([]);
    setOneTimeSecret(null);
  }

  async function handleCreateSocio(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOneTimeSecret(null);
    const res = await fetch("/api/platform-admin/socios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombreComercial,
        slug,
        ownerName,
        ownerEmail: ownerEmail || undefined,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      socio?: SocioSummary;
      temporaryPassword?: string;
    };
    if (!res.ok || !data.socio || !data.temporaryPassword) {
      setError(data.error ?? "No se pudo crear el socio.");
      return;
    }
    setOneTimeSecret({
      label: `Socio "${data.socio.nombreComercial}" creado (${data.socio.primaryHost})`,
      email: data.socio.ownerEmail,
      password: data.temporaryPassword,
    });
    setNombreComercial("");
    setSlug("");
    setOwnerName("");
    setOwnerEmail("");
    await refreshSession();
  }

  async function handleSuspend(socio: SocioSummary) {
    const motivo = window.prompt(`Motivo para suspender a "${socio.nombreComercial}":`);
    if (!motivo || motivo.trim().length < 3) return;
    setError(null);
    const res = await fetch(`/api/platform-admin/socios/${socio.id}/suspend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "No se pudo suspender el socio.");
      return;
    }
    await refreshSession();
  }

  async function handleReactivate(socio: SocioSummary) {
    setError(null);
    const res = await fetch(`/api/platform-admin/socios/${socio.id}/reactivate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "No se pudo reactivar el socio.");
      return;
    }
    await refreshSession();
  }

  async function handleResetPassword(socio: SocioSummary) {
    if (!window.confirm(`¿Restablecer la contraseña temporal del dueño de "${socio.nombreComercial}"?`)) {
      return;
    }
    setError(null);
    setOneTimeSecret(null);
    const res = await fetch(`/api/platform-admin/socios/${socio.id}/reset-password`, {
      method: "POST",
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      ownerEmail?: string;
      temporaryPassword?: string;
    };
    if (!res.ok || !data.ownerEmail || !data.temporaryPassword) {
      setError(data.error ?? "No se pudo restablecer la contraseña.");
      return;
    }
    setOneTimeSecret({
      label: `Contraseña restablecida para "${socio.nombreComercial}"`,
      email: data.ownerEmail,
      password: data.temporaryPassword,
    });
  }

  if (loading) {
    return <main style={{ padding: 32 }}>Cargando consola de plataforma...</main>;
  }

  if (!admin) {
    return (
      <main style={{ maxWidth: 420, margin: "64px auto", padding: 24, background: "var(--surface-card)", borderRadius: 12, border: "1px solid var(--border-line)" }}>
        <h1 style={{ marginTop: 0, fontSize: 22 }}>Consola de Plataforma</h1>
        <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
          Acceso exclusivo para alta, suspensión y reactivación de socios. Sin visibilidad de cifras financieras.
        </p>
        {error && <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>{error}</p>}
        <form onSubmit={handleLogin} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span>Correo administrador</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid var(--border-line)" }}
            />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span>Contraseña</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid var(--border-line)" }}
            />
          </label>
          <button
            type="submit"
            style={{
              padding: "12px 16px",
              borderRadius: 8,
              border: "none",
              background: "var(--brand-primary)",
              color: "var(--brand-on-primary)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Ingresar
          </button>
        </form>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 1080, margin: "32px auto", padding: "0 20px", display: "grid", gap: 24 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24 }}>Consola del Administrador de Plataforma</h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: 14 }}>
            Sesión: <strong>{admin.name}</strong> ({admin.email}) · BD:{" "}
            <strong>{health?.dbOk ? "Operativa" : "Error"}</strong> · Socios activos:{" "}
            <strong>{health?.activeSocios ?? 0}</strong> / {health?.totalSocios ?? 0}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          style={{ padding: "10px 14px", borderRadius: 8, border: "1px solid var(--border-line)", background: "#fff", cursor: "pointer" }}
        >
          Cerrar sesión
        </button>
      </header>

      {error && (
        <div role="alert" style={{ padding: 12, borderRadius: 8, background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca" }}>
          {error}
        </div>
      )}

      {oneTimeSecret && (
        <div role="status" style={{ padding: 16, borderRadius: 8, background: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0" }}>
          <strong>{oneTimeSecret.label}</strong>
          <p style={{ margin: "8px 0 0" }}>
            Correo dueño: <code>{oneTimeSecret.email}</code> · Contraseña temporal (se muestra una sola vez):{" "}
            <code>{oneTimeSecret.password}</code>
          </p>
        </div>
      )}

      <section style={{ background: "var(--surface-card)", padding: 20, borderRadius: 12, border: "1px solid var(--border-line)" }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Dar de alta nuevo socio</h2>
        <form onSubmit={handleCreateSocio} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span>Nombre comercial</span>
            <input required value={nombreComercial} onChange={(e) => setNombreComercial(e.target.value)} placeholder="Ej. Comercial Norte S.A.C." style={{ padding: 10, borderRadius: 8, border: "1px solid var(--border-line)" }} />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span>Slug subdominio</span>
            <input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="ej. comercial-norte" style={{ padding: 10, borderRadius: 8, border: "1px solid var(--border-line)" }} />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span>Nombre del socio dueño</span>
            <input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Nombre completo" style={{ padding: 10, borderRadius: 8, border: "1px solid var(--border-line)" }} />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span>Correo interno (opcional)</span>
            <input value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="dueno@slug" style={{ padding: 10, borderRadius: 8, border: "1px solid var(--border-line)" }} />
          </label>
          <div style={{ display: "flex", alignItems: "end" }}>
            <button type="submit" style={{ width: "100%", padding: "11px 16px", borderRadius: 8, border: "none", background: "var(--brand-primary)", color: "var(--brand-on-primary)", fontWeight: 600, cursor: "pointer" }}>
              Crear socio
            </button>
          </div>
        </form>
      </section>

      <section style={{ background: "var(--surface-card)", padding: 20, borderRadius: 12, border: "1px solid var(--border-line)", overflowX: "auto" }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Socios registrados ({socios.length})</h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border-line)" }}>
              <th style={{ padding: "8px 6px" }}>Socio</th>
              <th style={{ padding: "8px 6px" }}>Subdominio</th>
              <th style={{ padding: "8px 6px" }}>Dueño</th>
              <th style={{ padding: "8px 6px" }}>Estado</th>
              <th style={{ padding: "8px 6px" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {socios.map((s) => (
              <tr key={s.id} style={{ borderBottom: "1px solid var(--border-line)" }}>
                <td style={{ padding: "10px 6px", fontWeight: 600 }}>{s.nombreComercial}</td>
                <td style={{ padding: "10px 6px" }}><code>{s.primaryHost}</code></td>
                <td style={{ padding: "10px 6px" }}>{s.ownerName} <br /><small style={{ color: "var(--text-muted)" }}>{s.ownerEmail}</small></td>
                <td style={{ padding: "10px 6px" }}>
                  <span style={{ padding: "4px 8px", borderRadius: 999, fontWeight: 600, fontSize: 12, background: s.estado === "ACTIVO" ? "#dcfce7" : "#fee2e2", color: s.estado === "ACTIVO" ? "#166534" : "#991b1b" }}>
                    {s.estado}
                  </span>
                </td>
                <td style={{ padding: "10px 6px", display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {s.estado === "ACTIVO" ? (
                    <button type="button" onClick={() => handleSuspend(s)} style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #fecaca", background: "#fff", color: "#991b1b", cursor: "pointer" }}>
                      Suspender
                    </button>
                  ) : (
                    <button type="button" onClick={() => handleReactivate(s)} style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #bbf7d0", background: "#fff", color: "#166534", cursor: "pointer" }}>
                      Reactivar
                    </button>
                  )}
                  <button type="button" onClick={() => handleResetPassword(s)} style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid var(--border-line)", background: "#fff", cursor: "pointer" }}>
                    Reset clave
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
