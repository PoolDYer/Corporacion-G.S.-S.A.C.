"use client";

import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type {
  PlatformAdminUser,
  SocioEventRecord,
  SocioSummary,
} from "../../domain/entities/socio";

interface HealthInfo {
  readonly dbOk: boolean;
  readonly totalSocios: number;
  readonly activeSocios: number;
}

interface ToastItem {
  readonly id: number;
  readonly kind: "success" | "danger";
  readonly message: string;
}

function slugifyName(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

function buildPortalUrl(primaryHost: string): string {
  if (typeof window === "undefined") return `http://${primaryHost}`;
  const proto = window.location.protocol;
  const port = window.location.port ? `:${window.location.port}` : "";
  return `${proto}//${primaryHost}${port}/login`;
}

export function PlatformAdminConsole() {
  const [admin, setAdmin] = useState<PlatformAdminUser | null>(null);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [socios, setSocios] = useState<SocioSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [oneTimeSecret, setOneTimeSecret] = useState<{
    label: string;
    primaryHost: string;
    email: string;
    password: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Filtros
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVO" | "SUSPENDIDO">("ALL");

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Modales
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [nombreComercial, setNombreComercial] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");

  const [suspendTarget, setSuspendTarget] = useState<SocioSummary | null>(null);
  const [suspendReason, setSuspendReason] = useState("");

  const [resetTarget, setResetTarget] = useState<SocioSummary | null>(null);

  const [eventsTarget, setEventsTarget] = useState<SocioSummary | null>(null);
  const [eventsList, setEventsList] = useState<SocioEventRecord[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);

  function pushToast(kind: "success" | "danger", message: string) {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField((c) => (c === key ? null : c)), 1800);
    } catch {
      pushToast("danger", "No se pudo copiar al portapapeles.");
    }
  }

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

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowCreateModal(false);
        setSuspendTarget(null);
        setResetTarget(null);
        setEventsTarget(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredSocios = useMemo(() => {
    const q = search.trim().toLowerCase();
    return socios.filter((s) => {
      if (statusFilter !== "ALL" && s.estado !== statusFilter) return false;
      if (!q) return true;
      return (
        s.nombreComercial.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.primaryHost.toLowerCase().includes(q) ||
        s.ownerName.toLowerCase().includes(q) ||
        s.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [socios, search, statusFilter]);

  const suspendedCount = socios.filter((s) => s.estado === "SUSPENDIDO").length;

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/platform-admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Credenciales inválidas.");
        return;
      }
      setPassword("");
      await refreshSession();
    } finally {
      setSubmitting(false);
    }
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
    setSubmitting(true);
    try {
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
        label: `Socio "${data.socio.nombreComercial}" aprovisionado`,
        primaryHost: data.socio.primaryHost,
        email: data.socio.ownerEmail,
        password: data.temporaryPassword,
      });
      setNombreComercial("");
      setSlug("");
      setSlugTouched(false);
      setOwnerName("");
      setOwnerEmail("");
      setShowCreateModal(false);
      pushToast("success", `Socio "${data.socio.nombreComercial}" creado con sus 2 áreas vacías.`);
      await refreshSession();
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmSuspend(e: FormEvent) {
    e.preventDefault();
    if (!suspendTarget || suspendReason.trim().length < 3) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/platform-admin/socios/${suspendTarget.id}/suspend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo: suspendReason.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        revokedSessions?: number;
      };
      if (!res.ok) {
        pushToast("danger", data.error ?? "No se pudo suspender el socio.");
        return;
      }
      pushToast(
        "success",
        `"${suspendTarget.nombreComercial}" suspendido (${data.revokedSessions ?? 0} sesiones revocadas).`,
      );
      setSuspendTarget(null);
      setSuspendReason("");
      await refreshSession();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReactivate(socio: SocioSummary) {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/platform-admin/socios/${socio.id}/reactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", data.error ?? "No se pudo reactivar el socio.");
        return;
      }
      pushToast("success", `"${socio.nombreComercial}" reactivado con todos sus datos intactos.`);
      await refreshSession();
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmResetPassword() {
    if (!resetTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/platform-admin/socios/${resetTarget.id}/reset-password`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        ownerEmail?: string;
        temporaryPassword?: string;
      };
      if (!res.ok || !data.ownerEmail || !data.temporaryPassword) {
        pushToast("danger", data.error ?? "No se pudo restablecer la contraseña.");
        return;
      }
      setOneTimeSecret({
        label: `Contraseña restablecida para "${resetTarget.nombreComercial}"`,
        primaryHost: resetTarget.primaryHost,
        email: data.ownerEmail,
        password: data.temporaryPassword,
      });
      pushToast("success", `Nueva clave temporal generada para "${resetTarget.nombreComercial}".`);
      setResetTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function openEvents(socio: SocioSummary) {
    setEventsTarget(socio);
    setEventsList([]);
    setEventsLoading(true);
    try {
      const res = await fetch(`/api/platform-admin/socios/${socio.id}/events`);
      if (res.ok) {
        const data = (await res.json()) as { events: SocioEventRecord[] };
        setEventsList(data.events);
      }
    } finally {
      setEventsLoading(false);
    }
  }

  if (loading) {
    return (
      <main id="main-content" style={{ maxWidth: 1180, margin: "40px auto", padding: "0 24px", display: "grid", gap: 20 }}>
        <div className="gs-skeleton" style={{ height: 64, width: "100%" }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="gs-skeleton" style={{ height: 112 }} />
          ))}
        </div>
        <div className="gs-skeleton" style={{ height: 320 }} />
      </main>
    );
  }

  if (!admin) {
    return (
      <div className="gs-auth-split">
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
                <ShieldCheck size={22} strokeWidth={1.8} />
              </div>
              <div>
                <strong style={{ display: "block", fontSize: 16 }}>Corporación G.S. S.A.C.</strong>
                <span style={{ fontSize: 12, opacity: 0.78 }}>Gobierno de Plataforma</span>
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

          <div style={{ display: "grid", gap: 18, maxWidth: 460 }}>
            <span
              className="gs-badge"
              style={{
                width: "fit-content",
                background: "rgba(16, 185, 129, 0.2)",
                color: "#a7f3d0",
                borderColor: "rgba(52, 211, 153, 0.35)",
              }}
            >
              <Lock size={13} /> Principio de Privacidad Estructural
            </span>
            <h1 style={{ margin: 0, fontSize: 36, fontWeight: 800, color: "#ffffff" }}>
              Consola del Administrador de Plataforma
            </h1>
            <p style={{ margin: 0, fontSize: 15, color: "rgba(241,245,249,0.84)" }}>
              Aprovisiona nuevos socios, suspende accesos con revocación atómica de sesiones y
              reactiva cuentas sin perder ningún dato. El rol <code>platform_admin_db</code> tiene
              bloqueo duro en las 22 tablas financieras.
            </p>
          </div>

          <p style={{ margin: 0, fontSize: 12, opacity: 0.72 }}>
            Seguridad verificada · PostgreSQL 17 FORCE RLS · Sin rankings ni totales grupales
          </p>
        </aside>

        <main id="main-content" className="gs-auth-panel">
          <div
            className="gs-card gs-animate-in"
            style={{ width: "100%", maxWidth: 440, padding: "clamp(24px, 4vw, 36px)", display: "grid", gap: 22 }}
          >
            <div style={{ display: "grid", gap: 8 }}>
              <span className="gs-badge gs-badge-brand" style={{ width: "fit-content" }}>
                <ShieldCheck size={13} /> Acceso Administrativo
              </span>
              <h2 style={{ margin: 0, fontSize: 26 }}>Iniciar sesión</h2>
              <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
                Solo gestión de ciclo de vida de socios (alta, suspensión y reactivación).
              </p>
            </div>

            {error && (
              <div role="alert" className="gs-alert gs-alert-danger">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} style={{ display: "grid", gap: 16 }}>
              <div className="gs-field">
                <label htmlFor="admin-email" className="gs-label">
                  <span>Correo administrador *</span>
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
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@corporaciongs.local"
                    className="gs-input"
                    style={{ paddingLeft: 40 }}
                  />
                </div>
              </div>

              <div className="gs-field">
                <label htmlFor="admin-password" className="gs-label">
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
                    id="admin-password"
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

              <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary" style={{ width: "100%" }}>
                {submitting ? (
                  <>
                    <Loader2 size={17} className="gs-spin" /> Verificando acceso...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={17} /> Ingresar a la Consola
                  </>
                )}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      {/* Sticky Glass Header */}
      <header
        className="gs-glass"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          borderLeft: "none",
          borderRight: "none",
          borderTop: "none",
        }}
      >
        <div
          style={{
            maxWidth: 1220,
            margin: "0 auto",
            padding: "14px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 11,
                background: "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
                color: "#ffffff",
                display: "grid",
                placeItems: "center",
                boxShadow: "var(--shadow-brand)",
              }}
            >
              <ShieldCheck size={20} strokeWidth={1.8} />
            </div>
            <div>
              <strong style={{ display: "block", fontSize: 16, fontFamily: "var(--font-display)" }}>
                Consola de Plataforma
              </strong>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {admin.name} · <span className="gs-mono">{admin.email}</span>
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span className={health?.dbOk ? "gs-badge gs-badge-success" : "gs-badge gs-badge-danger"}>
              <span className="gs-pulse-dot" />
              {health?.dbOk ? "BD PostgreSQL operativa" : "BD con alerta"}
            </span>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowCreateModal(true);
              }}
              className="gs-btn gs-btn-primary gs-btn-sm"
            >
              <Plus size={16} /> Nuevo socio
            </button>
            <button
              type="button"
              onClick={() => void refreshSession()}
              className="gs-btn gs-btn-secondary gs-btn-sm"
              aria-label="Actualizar listado"
            >
              <RefreshCw size={15} />
            </button>
            <button type="button" onClick={handleLogout} className="gs-btn gs-btn-ghost gs-btn-sm">
              <LogOut size={15} /> Salir
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        style={{
          maxWidth: 1220,
          width: "100%",
          margin: "0 auto",
          padding: "28px 24px 64px",
          display: "grid",
          gap: 24,
        }}
      >
        {/* KPI Strip */}
        <section
          aria-label="Resumen operativo de plataforma"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
          }}
        >
          {[
            {
              label: "Total Socios",
              value: String(health?.totalSocios ?? socios.length),
              sub: "Espacios independientes",
              icon: Users,
              tint: "var(--brand-soft)",
              ink: "var(--brand-primary)",
            },
            {
              label: "Socios Activos",
              value: String(health?.activeSocios ?? socios.length - suspendedCount),
              sub: "Operando en tiempo real",
              icon: UserCheck,
              tint: "var(--status-success-bg)",
              ink: "var(--status-success-ink)",
            },
            {
              label: "Suspendidos",
              value: String(suspendedCount),
              sub: "Sesiones revocadas, datos intactos",
              icon: PauseCircle,
              tint: "var(--status-danger-bg)",
              ink: "var(--status-danger-ink)",
            },
            {
              label: "Aislamiento RLS",
              value: "0 / 22",
              sub: "Tablas financieras visibles al Admin",
              icon: Lock,
              tint: "var(--accent-soft)",
              ink: "var(--brand-accent)",
            },
          ].map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <article
                key={kpi.label}
                className={`gs-card gs-card-hover gs-animate-in gs-stagger-${idx + 1}`}
                style={{ padding: 20, display: "grid", gap: 12 }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>
                    {kpi.label}
                  </span>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: kpi.tint,
                      color: kpi.ink,
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                  </div>
                </div>
                <strong className="gs-tabular" style={{ fontSize: 28, fontFamily: "var(--font-display)" }}>
                  {kpi.value}
                </strong>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{kpi.sub}</span>
              </article>
            );
          })}
        </section>

        {/* Bóveda de Credencial Única */}
        {oneTimeSecret && (
          <section
            role="status"
            className="gs-card gs-animate-in"
            style={{
              padding: 22,
              background: "var(--status-success-bg)",
              borderColor: "var(--status-success-border)",
              color: "var(--status-success-ink)",
              display: "grid",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <CheckCircle2 size={22} />
                <div>
                  <strong style={{ fontSize: 16 }}>{oneTimeSecret.label}</strong>
                  <p style={{ margin: "2px 0 0", fontSize: 13, opacity: 0.9 }}>
                    Guarda y entrega esta contraseña temporal ahora; por seguridad se muestra una sola vez.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar aviso de credenciales"
                onClick={() => setOneTimeSecret(null)}
                className="gs-btn gs-btn-ghost gs-btn-sm"
                style={{ color: "inherit" }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 12,
              }}
            >
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "var(--surface-card)",
                  border: "1px solid var(--status-success-border)",
                  color: "var(--text-ink)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <small style={{ display: "block", color: "var(--text-muted)" }}>Correo titular</small>
                  <code style={{ fontSize: 13, wordBreak: "break-all" }}>{oneTimeSecret.email}</code>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText("email", oneTimeSecret.email)}
                  className="gs-btn gs-btn-secondary gs-btn-sm"
                >
                  {copiedField === "email" ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>

              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "var(--surface-card)",
                  border: "1px solid var(--status-success-border)",
                  color: "var(--text-ink)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <small style={{ display: "block", color: "var(--text-muted)" }}>Contraseña temporal</small>
                  <code style={{ fontSize: 13, fontWeight: 700 }}>{oneTimeSecret.password}</code>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText("pwd", oneTimeSecret.password)}
                  className="gs-btn gs-btn-secondary gs-btn-sm"
                >
                  {copiedField === "pwd" ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>

              <a
                href={buildPortalUrl(oneTimeSecret.primaryHost)}
                target="_blank"
                rel="noreferrer"
                className="gs-btn gs-btn-primary"
                style={{ width: "100%" }}
              >
                Abrir portal del socio <ExternalLink size={15} />
              </a>
            </div>
          </section>
        )}

        {/* Toolbar & Socios Directory */}
        <section className="gs-card gs-animate-in gs-stagger-3" style={{ padding: 24, display: "grid", gap: 18 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 14,
            }}
          >
            <div>
              <h1 style={{ margin: 0, fontSize: 20 }}>Directorio de Socios ({filteredSocios.length})</h1>
              <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                Cada socio opera con su propio subdominio, marca blanca y dos áreas aisladas.
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ position: "relative", minWidth: 230 }}>
                <Search
                  size={16}
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-muted)",
                    pointerEvents: "none",
                  }}
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar socio, slug o dueño..."
                  aria-label="Buscar socios"
                  className="gs-input"
                  style={{ paddingLeft: 36, minHeight: 38, fontSize: 14 }}
                />
              </div>

              <div
                role="tablist"
                aria-label="Filtrar por estado"
                style={{
                  display: "inline-flex",
                  padding: 3,
                  borderRadius: 11,
                  background: "var(--surface-bg)",
                  border: "1px solid var(--border-line)",
                }}
              >
                {(
                  [
                    { id: "ALL", label: "Todos" },
                    { id: "ACTIVO", label: "Activos" },
                    { id: "SUSPENDIDO", label: "Suspendidos" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === f.id}
                    onClick={() => setStatusFilter(f.id)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "none",
                      background: statusFilter === f.id ? "var(--surface-card)" : "transparent",
                      color: statusFilter === f.id ? "var(--text-ink)" : "var(--text-muted)",
                      boxShadow: statusFilter === f.id ? "var(--shadow-xs)" : "none",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "all 150ms ease",
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredSocios.length === 0 ? (
            <div
              style={{
                padding: "48px 20px",
                textAlign: "center",
                borderRadius: 16,
                border: "1px dashed var(--border-strong)",
                display: "grid",
                gap: 12,
                justifyItems: "center",
              }}
            >
              <Building2 size={32} style={{ color: "var(--text-muted)", opacity: 0.7 }} />
              <div>
                <strong style={{ display: "block", fontSize: 16 }}>
                  {socios.length === 0 ? "Aún no hay socios registrados" : "Sin resultados para este filtro"}
                </strong>
                <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
                  {socios.length === 0
                    ? "Crea tu primer socio para aprovisionar su subdominio y sus dos áreas de negocio."
                    : "Prueba limpiando el término de búsqueda o cambiando el estado."}
                </span>
              </div>
              {socios.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="gs-btn gs-btn-primary"
                >
                  <Plus size={16} /> Dar de alta primer socio
                </button>
              )}
            </div>
          ) : (
            <div className="gs-table-wrap">
              <table className="gs-table">
                <thead>
                  <tr>
                    <th>Socio / Razón</th>
                    <th>Portal asignado</th>
                    <th>Titular</th>
                    <th>Estado</th>
                    <th style={{ textAlign: "right" }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSocios.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                          <div
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 10,
                              background: "var(--brand-soft)",
                              color: "var(--brand-primary)",
                              fontWeight: 800,
                              fontSize: 14,
                              display: "grid",
                              placeItems: "center",
                              flexShrink: 0,
                            }}
                          >
                            {s.nombreComercial.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <strong style={{ display: "block" }}>{s.nombreComercial}</strong>
                            <small style={{ color: "var(--text-muted)" }} className="gs-mono">
                              slug: {s.slug}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <a
                          href={buildPortalUrl(s.primaryHost)}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            color: "var(--brand-primary)",
                            fontWeight: 600,
                            textDecoration: "none",
                            fontSize: 13,
                          }}
                          className="gs-mono"
                        >
                          {s.primaryHost} <ExternalLink size={13} />
                        </a>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{s.ownerName}</div>
                        <small style={{ color: "var(--text-muted)" }} className="gs-mono">
                          {s.ownerEmail}
                        </small>
                      </td>
                      <td>
                        <span
                          className={
                            s.estado === "ACTIVO" ? "gs-badge gs-badge-success" : "gs-badge gs-badge-danger"
                          }
                        >
                          {s.estado === "ACTIVO" ? <CheckCircle2 size={13} /> : <PauseCircle size={13} />}
                          {s.estado}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            onClick={() => void openEvents(s)}
                            className="gs-btn gs-btn-secondary gs-btn-sm"
                            title="Ver historial de eventos"
                          >
                            <History size={14} /> Auditoría
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetTarget(s)}
                            className="gs-btn gs-btn-secondary gs-btn-sm"
                          >
                            <KeyRound size={14} /> Clave
                          </button>
                          {s.estado === "ACTIVO" ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSuspendTarget(s);
                                setSuspendReason("");
                              }}
                              className="gs-btn gs-btn-danger gs-btn-sm"
                            >
                              <PauseCircle size={14} /> Suspender
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void handleReactivate(s)}
                              className="gs-btn gs-btn-success gs-btn-sm"
                            >
                              <PlayCircle size={14} /> Reactivar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* Modal: Nuevo Socio */}
      {showCreateModal && (
        <div
          className="gs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-create-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
        >
          <div className="gs-modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <h2 id="modal-create-title" style={{ margin: 0, fontSize: 21 }}>
                  Dar de alta nuevo socio
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                  Se aprovisionarán automáticamente sus 2 áreas vacías, marca base y clave temporal.
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setShowCreateModal(false)}
                className="gs-btn gs-btn-ghost gs-btn-sm"
              >
                <X size={18} />
              </button>
            </div>

            {error && (
              <div role="alert" className="gs-alert gs-alert-danger" style={{ marginBottom: 14 }}>
                <AlertCircle size={18} /> <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleCreateSocio} style={{ display: "grid", gap: 14 }}>
              <div className="gs-field">
                <label htmlFor="new-nombre" className="gs-label">
                  <span>Nombre comercial *</span>
                </label>
                <input
                  id="new-nombre"
                  required
                  value={nombreComercial}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNombreComercial(val);
                    if (!slugTouched) setSlug(slugifyName(val));
                  }}
                  placeholder="Ej. Distribuidora Norte S.A.C."
                  className="gs-input"
                />
              </div>

              <div className="gs-field">
                <label htmlFor="new-slug" className="gs-label">
                  <span>Slug de subdominio *</span>
                  <span className="gs-helper gs-mono">{slug || "mi-socio"}.localhost</span>
                </label>
                <input
                  id="new-slug"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                  placeholder="ej. norte"
                  className="gs-input gs-mono"
                />
              </div>

              <div className="gs-field">
                <label htmlFor="new-owner" className="gs-label">
                  <span>Nombre completo del socio dueño *</span>
                </label>
                <input
                  id="new-owner"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Ej. Carlos Mendoza"
                  className="gs-input"
                />
              </div>

              <div className="gs-field">
                <label htmlFor="new-owner-email" className="gs-label">
                  <span>Correo interno (opcional)</span>
                  <span className="gs-helper">Si se omite: dueno@{slug || "slug"}.localhost</span>
                </label>
                <input
                  id="new-owner-email"
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="carlos@norte.pe"
                  className="gs-input"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="gs-btn gs-btn-secondary"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="gs-spin" /> Aprovisionando...
                    </>
                  ) : (
                    <>
                      <Plus size={16} /> Crear socio
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Suspender Socio */}
      {suspendTarget && (
        <div
          className="gs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSuspendTarget(null);
          }}
        >
          <div className="gs-modal">
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "var(--status-danger-bg)",
                  color: "var(--status-danger-ink)",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <ShieldAlert size={22} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Suspender a {suspendTarget.nombreComercial}</h2>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Revocará inmediatamente todas las sesiones del socio y sus colaboradores.
                </span>
              </div>
            </div>

            <form onSubmit={confirmSuspend} style={{ display: "grid", gap: 14 }}>
              <div className="gs-field">
                <label htmlFor="suspend-reason" className="gs-label">
                  <span>Motivo de auditoría *</span>
                </label>
                <input
                  id="suspend-reason"
                  required
                  minLength={3}
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="Ej. Pausa administrativa solicitada por coordinación"
                  className="gs-input"
                />
                <span className="gs-helper">
                  Ningún dato financiero o de inventario será eliminado; podrás reactivarlo cuando desees.
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setSuspendTarget(null)}
                  className="gs-btn gs-btn-secondary"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="gs-btn gs-btn-danger">
                  {submitting ? <Loader2 size={15} className="gs-spin" /> : <PauseCircle size={15} />}
                  Confirmar suspensión
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reset Password */}
      {resetTarget && (
        <div
          className="gs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetTarget(null);
          }}
        >
          <div className="gs-modal">
            <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Restablecer clave titular</h2>
            <p style={{ margin: "0 0 18px", fontSize: 14, color: "var(--text-muted)" }}>
              Se generará una nueva contraseña temporal para <strong>{resetTarget.ownerName}</strong>{" "}
              (<code>{resetTarget.ownerEmail}</code>) y se le pedirá cambiarla al ingresar.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="gs-btn gs-btn-secondary"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void confirmResetPassword()}
                className="gs-btn gs-btn-primary"
              >
                {submitting ? <Loader2 size={15} className="gs-spin" /> : <KeyRound size={15} />}
                Generar nueva clave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Auditoría de Eventos */}
      {eventsTarget && (
        <div
          className="gs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEventsTarget(null);
          }}
        >
          <div className="gs-modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Historial — {eventsTarget.nombreComercial}</h2>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Bitácora inmutable de ciclo de vida del socio
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEventsTarget(null)}
                className="gs-btn gs-btn-ghost gs-btn-sm"
              >
                <X size={18} />
              </button>
            </div>

            {eventsLoading ? (
              <div style={{ display: "grid", gap: 10 }}>
                <div className="gs-skeleton" style={{ height: 52 }} />
                <div className="gs-skeleton" style={{ height: 52 }} />
              </div>
            ) : eventsList.length === 0 ? (
              <p style={{ color: "var(--text-muted)", fontSize: 14 }}>Sin eventos registrados.</p>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {eventsList.map((ev) => (
                  <div
                    key={ev.id}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: "var(--surface-bg)",
                      border: "1px solid var(--border-line)",
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span
                        className={
                          ev.accion === "SUSPENDIDO"
                            ? "gs-badge gs-badge-danger"
                            : ev.accion === "CREADO" || ev.accion === "REACTIVADO"
                              ? "gs-badge gs-badge-success"
                              : "gs-badge gs-badge-brand"
                        }
                      >
                        {ev.accion}
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                        className="gs-tabular"
                      >
                        <Clock size={12} /> {new Date(ev.createdAt).toLocaleString("es-PE")}
                      </span>
                    </div>
                    {ev.motivo && <span style={{ fontSize: 13 }}>{ev.motivo}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="gs-toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="gs-toast">
            {t.kind === "success" ? (
              <CheckCircle2 size={18} style={{ color: "#10b981", flexShrink: 0 }} />
            ) : (
              <AlertCircle size={18} style={{ color: "#ef4444", flexShrink: 0 }} />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
