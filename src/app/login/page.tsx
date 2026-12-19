"use client";

import { useState, type FormEvent } from "react";

export default function SocioLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (!res.ok) {
        if (data.code === "SOCIO_SUSPENDED") {
          window.location.href = "/suspendido";
          return;
        }
        setError(data.error ?? "No se pudo iniciar sesión.");
        return;
      }
      window.location.href = "/dashboard";
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 420, margin: "72px auto", padding: 24, background: "var(--surface-card)", borderRadius: 12, border: "1px solid var(--border-line)" }}>
      <h1 style={{ marginTop: 0, fontSize: 22 }}>Iniciar sesión</h1>
      <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
        Ingresa con tu correo interno y contraseña para acceder a tus dos áreas de negocio.
      </p>
      {error && <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>{error}</p>}
      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
        <label style={{ display: "grid", gap: 4 }}>
          <span>Correo interno</span>
          <input required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="dueno@tu-slug" style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid var(--border-line)" }} />
        </label>
        <label style={{ display: "grid", gap: 4 }}>
          <span>Contraseña</span>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid var(--border-line)" }} />
        </label>
        <button type="submit" disabled={loading} style={{ padding: "12px 16px", borderRadius: 8, border: "none", background: "var(--brand-primary)", color: "var(--brand-on-primary)", fontWeight: 600, cursor: "pointer" }}>
          {loading ? "Validando..." : "Ingresar al panel"}
        </button>
      </form>
    </main>
  );
}
