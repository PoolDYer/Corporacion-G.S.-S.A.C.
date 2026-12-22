"use client";

import { AnimatePresence, motion } from "motion/react";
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
  LayoutGrid,
  List,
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
  Sparkles,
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

const SPRING_SNAPPY = { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 };
const SPRING_SMOOTH = { type: "spring" as const, stiffness: 280, damping: 28, mass: 0.9 };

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

  // Vista y filtros
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVO" | "SUSPENDIDO">("ALL");
  const [viewMode, setViewMode] = useState<"CARDS" | "TABLE">("CARDS");

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Slide-Over Drawers & Modals
  const [showCreateDrawer, setShowCreateDrawer] = useState(false);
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
        setShowCreateDrawer(false);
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
      setShowCreateDrawer(false);
      pushToast("success", `Socio "${data.socio.nombreComercial}" listo con sus 2 áreas vacías.`);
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
      <main id="main-content" style={{ maxWidth: 1220, margin: "40px auto", padding: "0 24px", display: "grid", gap: 20 }}>
        <div className="gs-skeleton" style={{ height: 64 }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="gs-skeleton" style={{ height: 118 }} />
          ))}
        </div>
        <div className="gs-skeleton" style={{ height: 320 }} />
      </main>
    );
  }

  if (!admin) {
    return (
      <div className="gs-auth-split">
        <aside className="gs-auth-hero gs-dark-stage" style={{ borderRadius: 0, border: "none" }}>
          <div
            className="gs-aurora-orb"
            style={{ width: 400, height: 400, top: -120, right: -80, background: "rgba(37, 99, 235, 0.36)" }}
          />
          <div
            className="gs-aurora-orb"
            style={{ width: 320, height: 320, bottom: -110, left: -50, background: "rgba(6, 182, 212, 0.28)", animationDelay: "-5s" }}
          />

          <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: "linear-gradient(135deg, #2563eb, #06b6d4)",
                  color: "#ffffff",
                  display: "grid",
                  placeItems: "center",
                  boxShadow: "0 12px 26px -6px rgba(37,99,235,0.65)",
                }}
              >
                <ShieldCheck size={22} strokeWidth={1.85} />
              </div>
              <div>
                <strong style={{ display: "block", fontSize: 15 }}>Corporación G.S. S.A.C.</strong>
                <span style={{ fontSize: 12, opacity: 0.78 }}>Gobierno Multi-Tenant</span>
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
            style={{ position: "relative", zIndex: 2, display: "grid", gap: 18, maxWidth: 480 }}
          >
            <span
              className="gs-badge"
              style={{
                width: "fit-content",
                background: "rgba(16, 185, 129, 0.16)",
                color: "#6ee7b7",
                borderColor: "rgba(52, 211, 153, 0.3)",
              }}
            >
              <Lock size={13} /> Privacidad Estructural Verificada
            </span>
            <h1 className="gs-gradient-text" style={{ margin: 0, fontSize: 38, fontWeight: 800 }}>
              Consola del Administrador de Plataforma
            </h1>
            <p style={{ margin: 0, fontSize: 15, color: "rgba(226,232,240,0.82)" }}>
              Aprovisiona nuevos socios en segundos, suspende accesos cerrando sesiones al instante
              y reactiva cuentas sin perder ningún dato. El administrador únicamente gestiona
              cuentas y no tiene acceso a ventas, stock ni balances financieros.
            </p>
          </motion.div>

          <p style={{ position: "relative", zIndex: 2, margin: 0, fontSize: 12, opacity: 0.68 }}>
            Privacidad garantizada por socio · Registro de auditoría activo
          </p>
        </aside>

        <main id="main-content" className="gs-auth-panel">
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={SPRING_SMOOTH}
            className="gs-card"
            style={{ width: "100%", maxWidth: 444, padding: "clamp(26px, 4vw, 38px)", display: "grid", gap: 22 }}
          >
            <div style={{ display: "grid", gap: 8 }}>
              <span className="gs-badge gs-badge-brand" style={{ width: "fit-content" }}>
                <ShieldCheck size={13} /> Acceso Exclusivo de Gobierno
              </span>
              <h2 style={{ margin: 0, fontSize: 27 }}>Iniciar sesión</h2>
              <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
                Solo gestión de socios (alta, suspensión, reactivación y reset de clave).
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
                    aria-label={showPassword ? "Ocultar" : "Mostrar"}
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
                    <Loader2 size={17} className="gs-spin" /> Validando acceso...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={17} /> Ingresar a la Consola
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </main>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      {/* Frosted Topbar */}
      <header
        className="gs-glass"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          borderTop: "none",
          borderLeft: "none",
          borderRight: "none",
        }}
      >
        <div
          style={{
            maxWidth: 1240,
            margin: "0 auto",
            padding: "13px 24px",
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
                borderRadius: 12,
                background: "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
                color: "#ffffff",
                display: "grid",
                placeItems: "center",
                boxShadow: "var(--shadow-brand)",
              }}
            >
              <ShieldCheck size={20} strokeWidth={1.85} />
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

          <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
            <span className={health?.dbOk ? "gs-badge gs-badge-success gs-hide-sm" : "gs-badge gs-badge-danger gs-hide-sm"}>
              <span className="gs-pulse-dot" />
              {health?.dbOk ? "Sistema operativo" : "Servicio con alerta"}
            </span>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowCreateDrawer(true);
              }}
              className="gs-btn gs-btn-primary gs-btn-sm"
            >
              <Plus size={16} /> Nuevo socio
            </button>
            <button
              type="button"
              onClick={() => void refreshSession()}
              className="gs-btn gs-btn-secondary gs-btn-sm gs-hide-sm"
              aria-label="Actualizar"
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
          maxWidth: 1240,
          width: "100%",
          margin: "0 auto",
          padding: "28px 24px 72px",
          display: "grid",
          gap: 24,
        }}
      >
        {/* KPI Strip */}
        <section
          aria-label="Indicadores de plataforma"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
            gap: 16,
          }}
        >
          {[
            {
              label: "Total Socios",
              value: health?.totalSocios ?? socios.length,
              sub: "Espacios independientes registrados",
              icon: Users,
              tint: "var(--brand-soft)",
              ink: "var(--brand-primary)",
            },
            {
              label: "Socios Activos",
              value: health?.activeSocios ?? socios.length - suspendedCount,
              sub: "Operando con subdominio/marca",
              icon: UserCheck,
              tint: "var(--status-success-bg)",
              ink: "var(--status-success-ink)",
            },
            {
              label: "Suspendidos",
              value: suspendedCount,
              sub: "Sesiones revocadas, datos intactos",
              icon: PauseCircle,
              tint: "var(--status-danger-bg)",
              ink: "var(--status-danger-ink)",
            },
            {
              label: "Privacidad Financiera",
              value: "100 %",
              sub: "Sin acceso a datos financieros de socios",
              icon: Lock,
              tint: "var(--accent-soft)",
              ink: "var(--brand-accent)",
            },
          ].map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <motion.article
                key={kpi.label}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING_SMOOTH, delay: idx * 0.05 }}
                whileHover={{ y: -3 }}
                className="gs-card gs-card-hover"
                style={{ padding: 20, display: "grid", gap: 10 }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>
                    {kpi.label}
                  </span>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      background: kpi.tint,
                      color: kpi.ink,
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    <Icon size={18} strokeWidth={1.85} />
                  </div>
                </div>
                <strong className="gs-tabular" style={{ fontSize: 30, fontFamily: "var(--font-display)" }}>
                  {kpi.value}
                </strong>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{kpi.sub}</span>
              </motion.article>
            );
          })}
        </section>

        {/* Bóveda de Credencial Única */}
        <AnimatePresence>
          {oneTimeSecret && (
            <motion.section
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={SPRING_SNAPPY}
              role="status"
              className="gs-card"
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
                      Entrega estas credenciales al titular; la clave temporal solo se muestra una vez.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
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
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 12,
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
                    borderRadius: 12,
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
            </motion.section>
          )}
        </AnimatePresence>

        {/* Directory Header + Controls */}
        <section className="gs-card" style={{ padding: 24, display: "grid", gap: 20 }}>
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
              <h1 style={{ margin: 0, fontSize: 21 }}>
                Directorio de Socios ({filteredSocios.length})
              </h1>
              <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                Gestiona altas, suspensiones instantáneas y accesos independientes por subdominio.
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ position: "relative", minWidth: 230 }}>
                <Search
                  size={15}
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

              {/* Animated Segmented Filter */}
              <div
                role="tablist"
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
                      position: "relative",
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "none",
                      background: "transparent",
                      color: statusFilter === f.id ? "var(--text-ink)" : "var(--text-muted)",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {statusFilter === f.id && (
                      <motion.span
                        layoutId="admin-filter-pill"
                        transition={SPRING_SNAPPY}
                        style={{
                          position: "absolute",
                          inset: 0,
                          borderRadius: 8,
                          background: "var(--surface-card)",
                          boxShadow: "var(--shadow-xs)",
                          zIndex: 0,
                        }}
                      />
                    )}
                    <span style={{ position: "relative", zIndex: 1 }}>{f.label}</span>
                  </button>
                ))}
              </div>

              {/* Cards / Table Switcher */}
              <div
                style={{
                  display: "inline-flex",
                  padding: 3,
                  borderRadius: 10,
                  background: "var(--surface-bg)",
                  border: "1px solid var(--border-line)",
                }}
              >
                <button
                  type="button"
                  aria-label="Vista tarjetas"
                  onClick={() => setViewMode("CARDS")}
                  className="gs-btn gs-btn-ghost gs-btn-sm"
                  style={{
                    minHeight: 30,
                    padding: "0 9px",
                    background: viewMode === "CARDS" ? "var(--surface-card)" : "transparent",
                    color: viewMode === "CARDS" ? "var(--brand-primary)" : "var(--text-muted)",
                  }}
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Vista tabla"
                  onClick={() => setViewMode("TABLE")}
                  className="gs-btn gs-btn-ghost gs-btn-sm"
                  style={{
                    minHeight: 30,
                    padding: "0 9px",
                    background: viewMode === "TABLE" ? "var(--surface-card)" : "transparent",
                    color: viewMode === "TABLE" ? "var(--brand-primary)" : "var(--text-muted)",
                  }}
                >
                  <List size={15} />
                </button>
              </div>
            </div>
          </div>

          {filteredSocios.length === 0 ? (
            <div
              style={{
                padding: "56px 20px",
                textAlign: "center",
                borderRadius: 18,
                border: "1px dashed var(--border-strong)",
                display: "grid",
                gap: 14,
                justifyItems: "center",
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  background: "var(--brand-soft)",
                  color: "var(--brand-primary)",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Building2 size={26} />
              </div>
              <div>
                <strong style={{ display: "block", fontSize: 17 }}>
                  {socios.length === 0 ? "Aún no hay socios aprovisionados" : "Sin coincidencias"}
                </strong>
                <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
                  {socios.length === 0
                    ? "Crea tu primer socio para habilitar su portal de marca blanca y sus 2 áreas."
                    : "Ajusta la búsqueda o el estado para ver los demás socios."}
                </span>
              </div>
              {socios.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowCreateDrawer(true)}
                  className="gs-btn gs-btn-primary"
                >
                  <Plus size={16} /> Dar de alta primer socio
                </button>
              )}
            </div>
          ) : viewMode === "CARDS" ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))",
                gap: 16,
              }}
            >
              {filteredSocios.map((s, idx) => (
                <motion.article
                  key={s.id}
                  layout
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...SPRING_SMOOTH, delay: idx * 0.04 }}
                  whileHover={{ y: -3 }}
                  className="gs-card gs-card-hover"
                  style={{ padding: 20, display: "grid", gap: 16 }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 13,
                          background:
                            s.estado === "ACTIVO"
                              ? "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))"
                              : "var(--status-danger-bg)",
                          color: s.estado === "ACTIVO" ? "#ffffff" : "var(--status-danger-ink)",
                          fontWeight: 800,
                          fontSize: 15,
                          display: "grid",
                          placeItems: "center",
                          flexShrink: 0,
                        }}
                      >
                        {s.nombreComercial.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <strong style={{ display: "block", fontSize: 16 }}>{s.nombreComercial}</strong>
                        <span className="gs-mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          /{s.slug}
                        </span>
                      </div>
                    </div>
                    <span
                      className={
                        s.estado === "ACTIVO" ? "gs-badge gs-badge-success" : "gs-badge gs-badge-danger"
                      }
                    >
                      {s.estado === "ACTIVO" ? <CheckCircle2 size={12} /> : <PauseCircle size={12} />}
                      {s.estado}
                    </span>
                  </div>

                  <div
                    style={{
                      padding: "11px 13px",
                      borderRadius: 12,
                      background: "var(--surface-bg)",
                      border: "1px solid var(--border-line)",
                      display: "grid",
                      gap: 5,
                      fontSize: 13,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ color: "var(--text-muted)" }}>Titular</span>
                      <strong>{s.ownerName}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ color: "var(--text-muted)" }}>Correo</span>
                      <code style={{ fontSize: 12 }}>{s.ownerEmail}</code>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ color: "var(--text-muted)" }}>Portal</span>
                      <a
                        href={buildPortalUrl(s.primaryHost)}
                        target="_blank"
                        rel="noreferrer"
                        className="gs-mono"
                        style={{
                          color: "var(--brand-primary)",
                          fontWeight: 700,
                          textDecoration: "none",
                          fontSize: 12,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        {s.primaryHost} <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => void openEvents(s)}
                      className="gs-btn gs-btn-secondary gs-btn-sm"
                      style={{ flex: 1 }}
                    >
                      <History size={14} /> Auditoría
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetTarget(s)}
                      className="gs-btn gs-btn-secondary gs-btn-sm"
                      style={{ flex: 1 }}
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
                </motion.article>
              ))}
            </div>
          ) : (
            <div className="gs-table-wrap">
              <table className="gs-table">
                <thead>
                  <tr>
                    <th>Socio</th>
                    <th>Portal</th>
                    <th>Titular</th>
                    <th>Estado</th>
                    <th style={{ textAlign: "right" }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSocios.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.nombreComercial}</strong>
                        <small className="gs-mono" style={{ display: "block", color: "var(--text-muted)" }}>
                          {s.slug}
                        </small>
                      </td>
                      <td>
                        <a
                          href={buildPortalUrl(s.primaryHost)}
                          target="_blank"
                          rel="noreferrer"
                          className="gs-mono"
                          style={{ color: "var(--brand-primary)", fontWeight: 600, textDecoration: "none", fontSize: 13 }}
                        >
                          {s.primaryHost}
                        </a>
                      </td>
                      <td>
                        <div>{s.ownerName}</div>
                        <small className="gs-mono" style={{ color: "var(--text-muted)" }}>{s.ownerEmail}</small>
                      </td>
                      <td>
                        <span className={s.estado === "ACTIVO" ? "gs-badge gs-badge-success" : "gs-badge gs-badge-danger"}>
                          {s.estado}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          <button type="button" onClick={() => void openEvents(s)} className="gs-btn gs-btn-secondary gs-btn-sm">
                            <History size={14} />
                          </button>
                          <button type="button" onClick={() => setResetTarget(s)} className="gs-btn gs-btn-secondary gs-btn-sm">
                            <KeyRound size={14} />
                          </button>
                          {s.estado === "ACTIVO" ? (
                            <button type="button" onClick={() => { setSuspendTarget(s); setSuspendReason(""); }} className="gs-btn gs-btn-danger gs-btn-sm">
                              Suspender
                            </button>
                          ) : (
                            <button type="button" disabled={submitting} onClick={() => void handleReactivate(s)} className="gs-btn gs-btn-success gs-btn-sm">
                              Reactivar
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

      {/* Slide-Over Drawer: Nuevo Socio */}
      <AnimatePresence>
        {showCreateDrawer && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="gs-scrim"
              onClick={() => setShowCreateDrawer(false)}
            />
            <div className="gs-drawer-shell" role="dialog" aria-modal="true" aria-label="Dar de alta nuevo socio">
              <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={SPRING_SNAPPY}
                className="gs-drawer"
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, paddingBottom: 16, borderBottom: "1px solid var(--border-line)" }}>
                  <div>
                    <span className="gs-badge gs-badge-brand" style={{ marginBottom: 8 }}>
                      <Sparkles size={12} /> Aprovisionamiento automático
                    </span>
                    <h2 style={{ margin: 0, fontSize: 22 }}>Dar de alta nuevo socio</h2>
                    <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                      Creará su subdominio, marca blanca base, sus 2 áreas vacías y clave temporal.
                    </p>
                  </div>
                  <button type="button" onClick={() => setShowCreateDrawer(false)} className="gs-btn gs-btn-ghost gs-btn-sm">
                    <X size={18} />
                  </button>
                </div>

                {error && (
                  <div role="alert" className="gs-alert gs-alert-danger">
                    <AlertCircle size={18} /> <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleCreateSocio} style={{ display: "grid", gap: 16 }}>
                  <div className="gs-field">
                    <label htmlFor="new-nombre" className="gs-label">Nombre comercial *</label>
                    <input
                      id="new-nombre"
                      required
                      value={nombreComercial}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNombreComercial(val);
                        if (!slugTouched) setSlug(slugifyName(val));
                      }}
                      placeholder="Ej. Inversiones Norte S.A.C."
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
                      placeholder="norte"
                      className="gs-input gs-mono"
                    />
                  </div>

                  {/* Live URL Preview Pill */}
                  <div
                    style={{
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: "var(--brand-soft)",
                      border: "1px solid color-mix(in srgb, var(--brand-primary) 24%, transparent)",
                      fontSize: 12,
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>Portal privado que recibirá el socio:</span>
                    <code style={{ color: "var(--brand-primary)", fontWeight: 700, fontSize: 13 }}>
                      http://{slug || "slug"}.localhost:3000/login
                    </code>
                  </div>

                  <div className="gs-field">
                    <label htmlFor="new-owner" className="gs-label">Nombre completo del socio titular *</label>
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
                    </label>
                    <input
                      id="new-owner-email"
                      type="email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder={`dueno@${slug || "slug"}.localhost`}
                      className="gs-input"
                    />
                  </div>

                  <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
                    <button type="button" onClick={() => setShowCreateDrawer(false)} className="gs-btn gs-btn-secondary" style={{ flex: 1 }}>
                      Cancelar
                    </button>
                    <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary" style={{ flex: 1.5 }}>
                      {submitting ? <Loader2 size={16} className="gs-spin" /> : <Plus size={16} />}
                      Crear socio
                    </button>
                  </div>
                </form>
              </motion.aside>
            </div>
          </>
        )}
      </AnimatePresence>

      {/* Slide-Over Drawer: Auditoría */}
      <AnimatePresence>
        {eventsTarget && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="gs-scrim"
              onClick={() => setEventsTarget(null)}
            />
            <div className="gs-drawer-shell" role="dialog" aria-modal="true">
              <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={SPRING_SNAPPY}
                className="gs-drawer"
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 16, borderBottom: "1px solid var(--border-line)" }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 20 }}>Bitácora — {eventsTarget.nombreComercial}</h2>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Eventos inmutables de ciclo de vida</span>
                  </div>
                  <button type="button" onClick={() => setEventsTarget(null)} className="gs-btn gs-btn-ghost gs-btn-sm">
                    <X size={18} />
                  </button>
                </div>

                {eventsLoading ? (
                  <div style={{ display: "grid", gap: 10 }}>
                    <div className="gs-skeleton" style={{ height: 64 }} />
                    <div className="gs-skeleton" style={{ height: 64 }} />
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 12 }}>
                    {eventsList.map((ev) => (
                      <div
                        key={ev.id}
                        style={{
                          padding: 14,
                          borderRadius: 14,
                          background: "var(--surface-bg)",
                          border: "1px solid var(--border-line)",
                          display: "grid",
                          gap: 6,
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
                          <span className="gs-tabular" style={{ fontSize: 12, color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Clock size={12} /> {new Date(ev.createdAt).toLocaleString("es-PE")}
                          </span>
                        </div>
                        {ev.motivo && <span style={{ fontSize: 13 }}>{ev.motivo}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </motion.aside>
            </div>
          </>
        )}
      </AnimatePresence>

      {/* Modal: Suspender */}
      <AnimatePresence>
        {suspendTarget && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="gs-scrim" onClick={() => setSuspendTarget(null)} />
            <div className="gs-modal-shell" role="dialog" aria-modal="true">
              <motion.div initial={{ opacity: 0, scale: 0.94, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94 }} transition={SPRING_SNAPPY} className="gs-modal">
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: "var(--status-danger-bg)", color: "var(--status-danger-ink)", display: "grid", placeItems: "center" }}>
                    <ShieldAlert size={22} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 20 }}>Suspender a {suspendTarget.nombreComercial}</h2>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Revocación atómica de sesiones, 0 pérdida de datos.</span>
                  </div>
                </div>
                <form onSubmit={confirmSuspend} style={{ display: "grid", gap: 14 }}>
                  <div className="gs-field">
                    <label htmlFor="suspend-reason" className="gs-label">Motivo de auditoría *</label>
                    <input id="suspend-reason" required minLength={3} value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} placeholder="Ej. Pausa administrativa temporal" className="gs-input" />
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                    <button type="button" onClick={() => setSuspendTarget(null)} className="gs-btn gs-btn-secondary">Cancelar</button>
                    <button type="submit" disabled={submitting} className="gs-btn gs-btn-danger">
                      {submitting ? <Loader2 size={15} className="gs-spin" /> : <PauseCircle size={15} />}
                      Confirmar suspensión
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      {/* Modal: Reset Clave */}
      <AnimatePresence>
        {resetTarget && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="gs-scrim" onClick={() => setResetTarget(null)} />
            <div className="gs-modal-shell" role="dialog" aria-modal="true">
              <motion.div initial={{ opacity: 0, scale: 0.94, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94 }} transition={SPRING_SNAPPY} className="gs-modal">
                <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Restablecer clave titular</h2>
                <p style={{ margin: "0 0 18px", fontSize: 14, color: "var(--text-muted)" }}>
                  Se generará una nueva clave temporal para <strong>{resetTarget.ownerName}</strong> (<code>{resetTarget.ownerEmail}</code>).
                </p>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button type="button" onClick={() => setResetTarget(null)} className="gs-btn gs-btn-secondary">Cancelar</button>
                  <button type="button" disabled={submitting} onClick={() => void confirmResetPassword()} className="gs-btn gs-btn-primary">
                    {submitting ? <Loader2 size={15} className="gs-spin" /> : <KeyRound size={15} />}
                    Generar nueva clave
                  </button>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      {/* Animated Toast Stack */}
      <div className="gs-toast-stack" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 30, scale: 0.95 }}
              transition={SPRING_SNAPPY}
              className="gs-toast"
            >
              {t.kind === "success" ? (
                <CheckCircle2 size={18} style={{ color: "#10b981", flexShrink: 0 }} />
              ) : (
                <AlertCircle size={18} style={{ color: "#ef4444", flexShrink: 0 }} />
              )}
              <span>{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
