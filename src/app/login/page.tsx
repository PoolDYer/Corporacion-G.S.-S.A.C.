"use client";

import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Palette,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

export default function SocioLoginPage() {
  const [hostLabel, setHostLabel] = useState("espacio-privado");
  const [step, setStep] = useState<"LOGIN" | "CHANGE_PASSWORD">("LOGIN");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setHostLabel(window.location.host);
  }, []);

  const passwordStrength =
    newPassword.length === 0
      ? 0
      : (newPassword.length >= 8 ? 1 : 0) +
        (/[A-Z]/.test(newPassword) ? 1 : 0) +
        (/[0-9]/.test(newPassword) ? 1 : 0) +
        (/[^A-Za-z0-9]/.test(newPassword) ? 1 : 0);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        user?: { mustChangePassword?: boolean };
      };
      if (!res.ok) {
        if (data.code === "SOCIO_SUSPENDED") {
          window.location.href = "/suspendido";
          return;
        }
        setError(data.error ?? "Credenciales inválidas o espacio no reconocido.");
        return;
      }

      if (data.user?.mustChangePassword) {
        setStep("CHANGE_PASSWORD");
        return;
      }

      window.location.href = "/dashboard";
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: password,
          newPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "No se pudo actualizar la contraseña.");
        return;
      }
      window.location.href = "/dashboard";
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="gs-auth-split">
      {/* Left Brand Showcase */}
      <aside className="gs-auth-hero">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: "rgba(255,255,255,0.16)",
                border: "1px solid rgba(255,255,255,0.22)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Building2 size={21} strokeWidth={1.8} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: 16 }}>Espacio Privado de Socio</strong>
              <span style={{ fontSize: 12, opacity: 0.78 }} className="gs-mono">
                {hostLabel}
              </span>
            </div>
          </div>
          <Link
            href="/"
            style={{
              fontSize: 13,
              color: "rgba(255,255,255,0.85)",
              textDecoration: "none",
              padding: "6px 12px",
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.2)",
            }}
          >
            Inicio
          </Link>
        </div>

        <div style={{ display: "grid", gap: 20, maxWidth: 460 }}>
          <h1 style={{ margin: 0, fontSize: 36, fontWeight: 800, color: "#ffffff" }}>
            Tus dos negocios, bajo tu propia marca y con privacidad total.
          </h1>
          <p style={{ margin: 0, fontSize: 15, color: "rgba(241,245,249,0.84)" }}>
            Gestiona tu inventario, ventas, caja, presupuestos y ganancia consolidada individual en
            un entorno cifrado y aislado por PostgreSQL Row Level Security.
          </p>

          <div style={{ display: "grid", gap: 12, marginTop: 6 }}>
            {[
              { icon: ShieldCheck, text: "Aislamiento RLS estricto: ningún otro socio ve tus datos." },
              { icon: Palette, text: "Personaliza colores WCAG AA, modo oscuro y dominio propio." },
              { icon: Lock, text: "Sesiones seguras HttpOnly + rotación obligatoria en primer ingreso." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.text} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: "rgba(255,255,255,0.12)",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                  </div>
                  <span style={{ fontSize: 14, color: "rgba(248,250,252,0.92)" }}>{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>

        <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>
          Corporación G.S. S.A.C. · Plataforma Multi-Tenant White-Label
        </p>
      </aside>

      {/* Right Interactive Auth Panel */}
      <main id="main-content" className="gs-auth-panel">
        <div
          className="gs-card gs-animate-in"
          style={{ width: "100%", maxWidth: 440, padding: "clamp(24px, 4vw, 36px)", display: "grid", gap: 22 }}
        >
          {step === "LOGIN" ? (
            <>
              <div style={{ display: "grid", gap: 8 }}>
                <span className="gs-badge gs-badge-brand" style={{ width: "fit-content" }}>
                  <Lock size={13} /> Acceso verificado · <span className="gs-mono">{hostLabel}</span>
                </span>
                <h2 style={{ margin: 0, fontSize: 26 }}>Iniciar sesión</h2>
                <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
                  Ingresa con el correo interno y contraseña de tu espacio de socio.
                </p>
              </div>

              {error && (
                <div role="alert" className="gs-alert gs-alert-danger">
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div>
                    <strong>No pudimos validar tu acceso</strong>
                    <div style={{ fontSize: 13, marginTop: 2 }}>{error}</div>
                  </div>
                </div>
              )}

              <form onSubmit={handleLogin} style={{ display: "grid", gap: 16 }}>
                <div className="gs-field">
                  <label htmlFor="socio-email" className="gs-label">
                    <span>Correo interno *</span>
                  </label>
                  <div style={{ position: "relative" }}>
                    <Mail
                      size={17}
                      style={{
                        position: "absolute",
                        left: 13,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--text-muted)",
                        pointerEvents: "none",
                      }}
                    />
                    <input
                      id="socio-email"
                      type="email"
                      required
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="dueno@tu-slug.localhost"
                      className="gs-input"
                      style={{ paddingLeft: 40 }}
                    />
                  </div>
                </div>

                <div className="gs-field">
                  <label htmlFor="socio-password" className="gs-label">
                    <span>Contraseña *</span>
                  </label>
                  <div style={{ position: "relative" }}>
                    <KeyRound
                      size={17}
                      style={{
                        position: "absolute",
                        left: 13,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--text-muted)",
                        pointerEvents: "none",
                      }}
                    />
                    <input
                      id="socio-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="gs-input"
                      style={{ paddingLeft: 40, paddingRight: 44 }}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                      onClick={() => setShowPassword((v) => !v)}
                      style={{
                        position: "absolute",
                        right: 6,
                        top: "50%",
                        transform: "translateY(-50%)",
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        border: "none",
                        background: "transparent",
                        color: "var(--text-muted)",
                        display: "grid",
                        placeItems: "center",
                        cursor: "pointer",
                      }}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <button type="submit" disabled={loading} className="gs-btn gs-btn-primary" style={{ width: "100%", marginTop: 4 }}>
                  {loading ? (
                    <>
                      <Loader2 size={17} className="gs-spin" /> Validando credenciales...
                    </>
                  ) : (
                    <>
                      Ingresar a mi panel <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </form>

              <div
                style={{
                  paddingTop: 14,
                  borderTop: "1px solid var(--border-line)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  fontSize: 13,
                  color: "var(--text-muted)",
                }}
              >
                <span>¿Eres administrador de plataforma?</span>
                <Link href="/admin" style={{ color: "var(--brand-primary)", fontWeight: 600, textDecoration: "none" }}>
                  Ir a /admin →
                </Link>
              </div>
            </>
          ) : (
            <>
              <div style={{ display: "grid", gap: 8 }}>
                <span className="gs-badge gs-badge-warning" style={{ width: "fit-content" }}>
                  <KeyRound size={13} /> Primer ingreso seguro
                </span>
                <h2 style={{ margin: 0, fontSize: 24 }}>Define tu contraseña definitiva</h2>
                <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
                  Por seguridad, debes reemplazar la contraseña temporal antes de abrir tu tablero.
                </p>
              </div>

              {error && (
                <div role="alert" className="gs-alert gs-alert-danger">
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} style={{ display: "grid", gap: 16 }}>
                <div className="gs-field">
                  <label htmlFor="new-pwd" className="gs-label">
                    <span>Nueva contraseña *</span>
                    <span className="gs-helper">Mínimo 8 caracteres</span>
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      id="new-pwd"
                      type={showNewPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Ej. MiEmpresa#2026"
                      className="gs-input"
                      style={{ paddingRight: 44 }}
                    />
                    <button
                      type="button"
                      aria-label={showNewPassword ? "Ocultar" : "Mostrar"}
                      onClick={() => setShowNewPassword((v) => !v)}
                      style={{
                        position: "absolute",
                        right: 6,
                        top: "50%",
                        transform: "translateY(-50%)",
                        width: 34,
                        height: 34,
                        border: "none",
                        background: "transparent",
                        color: "var(--text-muted)",
                        display: "grid",
                        placeItems: "center",
                        cursor: "pointer",
                      }}
                    >
                      {showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  {/* Indicador de fortaleza */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginTop: 4 }}>
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        style={{
                          height: 5,
                          borderRadius: 99,
                          background:
                            passwordStrength >= lvl
                              ? passwordStrength >= 3
                                ? "#10b981"
                                : "#f59e0b"
                              : "var(--border-line)",
                          transition: "background-color 220ms ease",
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="gs-field">
                  <label htmlFor="confirm-pwd" className="gs-label">
                    <span>Confirmar contraseña *</span>
                  </label>
                  <input
                    id="confirm-pwd"
                    type={showNewPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite tu nueva contraseña"
                    className="gs-input"
                  />
                </div>

                <button type="submit" disabled={loading} className="gs-btn gs-btn-primary" style={{ width: "100%" }}>
                  {loading ? (
                    <>
                      <Loader2 size={17} className="gs-spin" /> Guardando contraseña...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={17} /> Guardar y entrar al panel
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
