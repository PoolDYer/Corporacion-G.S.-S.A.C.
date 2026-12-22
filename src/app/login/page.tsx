"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Palette,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { SPRING_SNAPPY, SPRING_SMOOTH } from "../components/MotionPrimitives";

export default function SocioLoginPage() {
  const [hostLabel, setHostLabel] = useState("espacio-privado");
  const [isRootHost, setIsRootHost] = useState(false);
  const [jumpSlug, setJumpSlug] = useState("");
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
    const hn = window.location.hostname.toLowerCase();
    setIsRootHost(hn === "localhost" || hn === "127.0.0.1");
  }, []);

  function handleJumpToSocio(e: FormEvent) {
    e.preventDefault();
    const clean = jumpSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "");
    if (!clean) return;
    const port = window.location.port ? `:${window.location.port}` : "";
    window.location.href = `${window.location.protocol}//${clean}.localhost${port}/login`;
  }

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
        setError(data.error ?? "Credenciales inválidas o subdominio no registrado.");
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
      {/* Left Cinematic Atmospheric Stage */}
      <aside className="gs-auth-hero gs-dark-stage" style={{ borderRadius: 0, border: "none" }}>
        <div
          className="gs-aurora-orb"
          style={{
            width: 380,
            height: 380,
            top: -100,
            right: -80,
            background: "color-mix(in srgb, var(--brand-primary) 42%, transparent)",
          }}
        />
        <div
          className="gs-aurora-orb"
          style={{
            width: 300,
            height: 300,
            bottom: -100,
            left: -40,
            background: "color-mix(in srgb, var(--brand-accent) 34%, transparent)",
            animationDelay: "-6s",
          }}
        />

        <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
                color: "#ffffff",
                display: "grid",
                placeItems: "center",
                boxShadow: "var(--shadow-brand)",
              }}
            >
              <Building2 size={21} strokeWidth={1.85} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: 15 }}>Espacio Privado del Socio</strong>
              <span style={{ fontSize: 12, opacity: 0.78 }} className="gs-mono">
                {hostLabel}
              </span>
            </div>
          </div>
          <Link
            href="/"
            style={{
              fontSize: 13,
              color: "#e2e8f0",
              textDecoration: "none",
              padding: "7px 14px",
              borderRadius: 10,
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.16)",
            }}
          >
            ← Inicio
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_SMOOTH}
          style={{ position: "relative", zIndex: 2, display: "grid", gap: 22, maxWidth: 480 }}
        >
          <span
            className="gs-badge"
            style={{
              width: "fit-content",
              background: "rgba(255,255,255,0.1)",
              borderColor: "rgba(255,255,255,0.18)",
              color: "#e2e8f0",
            }}
          >
            <Sparkles size={13} style={{ color: "var(--brand-accent)" }} />
            Identidad propia · Entorno privado y seguro
          </span>

          <h1 className="gs-gradient-text" style={{ margin: 0, fontSize: 38, fontWeight: 800 }}>
            Control total de tus dos negocios en una sola suite.
          </h1>

          <p style={{ margin: 0, fontSize: 15, color: "rgba(226,232,240,0.82)" }}>
            Opera tu inventario, ventas mixtas, caja, presupuestos y consolidado individual con tu
            propia paleta WCAG AA y total privacidad frente a otros socios.
          </p>

          <div style={{ display: "grid", gap: 12 }}>
            {[
              { icon: ShieldCheck, text: "Tus ventas, stock y ganancias son 100 % privados." },
              { icon: Palette, text: "Personaliza logotipo, colores y modo claro u oscuro." },
              { icon: Lock, text: "Sesiones seguras con cierre automático de protección." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.text}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "11px 14px",
                    borderRadius: 14,
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                  }}
                >
                  <Icon size={18} style={{ color: "var(--brand-accent)", flexShrink: 0 }} />
                  <span style={{ fontSize: 13.5, color: "#f1f5f9" }}>{item.text}</span>
                </div>
              );
            })}
          </div>
        </motion.div>

        <p style={{ position: "relative", zIndex: 2, margin: 0, fontSize: 12, opacity: 0.65 }}>
          Corporación G.S. S.A.C. · Arquitectura Multi-Tenant White-Label
        </p>
      </aside>

      {/* Right Interactive Auth Card */}
      <main id="main-content" className="gs-auth-panel">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={SPRING_SMOOTH}
          className="gs-card"
          style={{
            width: "100%",
            maxWidth: 448,
            padding: "clamp(26px, 4vw, 38px)",
            overflow: "hidden",
          }}
        >
          <AnimatePresence mode="wait">
            {step === "LOGIN" ? (
              <motion.div
                key="step-login"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={SPRING_SNAPPY}
                style={{ display: "grid", gap: 22 }}
              >
                <div style={{ display: "grid", gap: 8 }}>
                  <span className="gs-badge gs-badge-brand" style={{ width: "fit-content" }}>
                    <Lock size={12} /> <span className="gs-mono">{hostLabel}</span>
                  </span>
                  <h2 style={{ margin: 0, fontSize: 27 }}>Bienvenido de nuevo</h2>
                  <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
                    Ingresa tus credenciales internas para abrir tu panel multi-área.
                  </p>
                </div>

                {isRootHost && (
                  <form
                    onSubmit={handleJumpToSocio}
                    style={{
                      padding: 14,
                      borderRadius: 14,
                      background: "var(--brand-soft)",
                      border: "1px solid color-mix(in srgb, var(--brand-primary) 24%, transparent)",
                      display: "grid",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: "var(--brand-primary)" }}>
                      <Globe size={15} /> Ingresa primero el subdominio de tu socio
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        value={jumpSlug}
                        onChange={(e) => setJumpSlug(e.target.value)}
                        placeholder="ej. norte"
                        aria-label="Slug del socio"
                        className="gs-input gs-mono"
                        style={{ minHeight: 38, fontSize: 13 }}
                      />
                      <button type="submit" className="gs-btn gs-btn-primary gs-btn-sm">
                        Ir <ArrowRight size={14} />
                      </button>
                    </div>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Te redirigirá a <code className="gs-mono">{jumpSlug || "slug"}.localhost:3000/login</code>
                    </span>
                  </form>
                )}

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    role="alert"
                    className="gs-alert gs-alert-danger"
                  >
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <strong>Acceso denegado</strong>
                      <div style={{ fontSize: 13, marginTop: 2 }}>{error}</div>
                    </div>
                  </motion.div>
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
                        <Loader2 size={17} className="gs-spin" /> Autenticando...
                      </>
                    ) : (
                      <>
                        Entrar a mi suite <ArrowRight size={16} />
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
                    fontSize: 13,
                    color: "var(--text-muted)",
                  }}
                >
                  <span>¿Administrador de plataforma?</span>
                  <Link href="/admin" style={{ color: "var(--brand-primary)", fontWeight: 700, textDecoration: "none" }}>
                    Consola Administrador →
                  </Link>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="step-change-pwd"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={SPRING_SNAPPY}
                style={{ display: "grid", gap: 20 }}
              >
                <div style={{ display: "grid", gap: 8 }}>
                  <span className="gs-badge gs-badge-warning" style={{ width: "fit-content" }}>
                    <KeyRound size={12} /> Activación segura · Paso 2 de 2
                  </span>
                  <h2 style={{ margin: 0, fontSize: 24 }}>Crea tu contraseña personal</h2>
                  <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
                    Reemplaza la clave temporal para proteger tu espacio financiero privado.
                  </p>
                </div>

                {isRootHost && (
                  <form
                    onSubmit={handleJumpToSocio}
                    style={{
                      padding: 14,
                      borderRadius: 14,
                      background: "var(--brand-soft)",
                      border: "1px solid color-mix(in srgb, var(--brand-primary) 24%, transparent)",
                      display: "grid",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: "var(--brand-primary)" }}>
                      <Globe size={15} /> Ingresa primero el subdominio de tu socio
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        value={jumpSlug}
                        onChange={(e) => setJumpSlug(e.target.value)}
                        placeholder="ej. norte"
                        aria-label="Slug del socio"
                        className="gs-input gs-mono"
                        style={{ minHeight: 38, fontSize: 13 }}
                      />
                      <button type="submit" className="gs-btn gs-btn-primary gs-btn-sm">
                        Ir <ArrowRight size={14} />
                      </button>
                    </div>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Te redirigirá a <code className="gs-mono">{jumpSlug || "slug"}.localhost:3000/login</code>
                    </span>
                  </form>
                )}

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
                      <span className="gs-helper">Mín. 8 caracteres</span>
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
                        placeholder="Ej. MiNegocio#2026"
                        className="gs-input"
                        style={{ paddingRight: 44 }}
                      />
                      <button
                        type="button"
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
                      placeholder="Repite la contraseña"
                      className="gs-input"
                    />
                  </div>

                  <button type="submit" disabled={loading} className="gs-btn gs-btn-primary" style={{ width: "100%" }}>
                    {loading ? (
                      <>
                        <Loader2 size={17} className="gs-spin" /> Activando espacio...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={17} /> Guardar y abrir mi panel
                      </>
                    )}
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </main>
    </div>
  );
}
