"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Coins,
  Globe,
  Layers,
  LayoutDashboard,
  Lock,
  Palette,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AnimatedMetric, SPRING_SNAPPY, SPRING_SMOOTH, SpotlightCard } from "./MotionPrimitives";

interface DemoSocioBrand {
  readonly id: string;
  readonly name: string;
  readonly host: string;
  readonly primary: string;
  readonly accent: string;
  readonly comunLabel: string;
  readonly propioLabel: string;
  readonly ingresos: number;
  readonly ganancia: number;
  readonly path: string;
}

const DEMO_BRANDS: readonly DemoSocioBrand[] = [
  {
    id: "zafiro",
    name: "Inversiones Norte",
    host: "norte.corporaciongs.com",
    primary: "#3b82f6",
    accent: "#06b6d4",
    comunLabel: "Distribuidora Norte",
    propioLabel: "Ferretería Industrial",
    ingresos: 48620,
    ganancia: 14950,
    path: "M 0 88 C 45 78, 70 62, 115 54 C 165 44, 195 58, 245 34 C 295 14, 330 22, 380 8",
  },
  {
    id: "esmeralda",
    name: "Grupo Sur Retail",
    host: "panel.gruposur.pe",
    primary: "#10b981",
    accent: "#14b8a6",
    comunLabel: "Comercial Sur",
    propioLabel: "Restaurante Marino",
    ingresos: 62410,
    ganancia: 21380,
    path: "M 0 92 C 55 86, 85 52, 130 48 C 180 42, 210 28, 260 24 C 310 18, 345 10, 380 6",
  },
  {
    id: "ambar",
    name: "Ápex Logística",
    host: "apex.corporaciongs.com",
    primary: "#f59e0b",
    accent: "#fb7185",
    comunLabel: "Abastecimiento Ápex",
    propioLabel: "Flota & Reparto",
    ingresos: 39850,
    ganancia: 12190,
    path: "M 0 84 C 48 64, 92 72, 135 52 C 185 32, 230 44, 275 26 C 320 12, 352 16, 380 12",
  },
  {
    id: "violeta",
    name: "Atelier Pacífico",
    host: "gestion.atelier.pe",
    primary: "#8b5cf6",
    accent: "#ec4899",
    comunLabel: "Comercializadora",
    propioLabel: "Estudio Creativo",
    ingresos: 54190,
    ganancia: 18740,
    path: "M 0 90 C 50 74, 90 66, 140 42 C 190 22, 225 36, 280 20 C 325 10, 355 12, 380 4",
  },
];

export function LandingExperience({
  limaDate,
  registeredModules,
}: {
  readonly limaDate: string;
  readonly registeredModules: readonly string[];
}) {
  const [activeDemo, setActiveDemo] = useState<DemoSocioBrand>(DEMO_BRANDS[0]!);
  const [demoCurrency, setDemoCurrency] = useState<"PEN" | "USD">("PEN");
  const rate = 3.75;

  const fmtDemo = (pen: number) => {
    const val = demoCurrency === "USD" ? pen / rate : pen;
    return `${demoCurrency === "USD" ? "US$ " : "S/ "}${Math.round(val).toLocaleString("es-PE")}`;
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      {/* Frosted Single-Row Top Navbar */}
      <header
        className="gs-glass"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 60,
          borderTop: "none",
          borderLeft: "none",
          borderRight: "none",
        }}
      >
        <div
          style={{
            maxWidth: 1220,
            margin: "0 auto",
            padding: "12px clamp(14px, 3vw, 24px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 11,
                background: `linear-gradient(135deg, ${activeDemo.primary}, ${activeDemo.accent})`,
                color: "#ffffff",
                display: "grid",
                placeItems: "center",
                boxShadow: `0 10px 24px -6px ${activeDemo.primary}80`,
                transition: "background 350ms ease, box-shadow 350ms ease",
                flexShrink: 0,
              }}
            >
              <Building2 size={19} strokeWidth={1.85} />
            </div>
            <div style={{ minWidth: 0 }}>
              <strong
                style={{
                  display: "block",
                  fontSize: 15,
                  fontFamily: "var(--font-display)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                Corporación G.S. S.A.C.
              </strong>
              <span
                className="gs-hide-sm"
                style={{ fontSize: 12, color: "var(--text-muted)" }}
              >
                Enterprise Multi-Socio Suite · Lima {limaDate}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <span className="gs-badge gs-badge-success gs-hide-sm">
              <span className="gs-pulse-dot" />
              FORCE RLS activo
            </span>
            <Link href="/login" className="gs-btn gs-btn-secondary gs-btn-sm gs-hide-sm">
              Acceso Socio
            </Link>
            <Link href="/admin" className="gs-btn gs-btn-primary gs-btn-sm">
              Consola Admin <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        style={{
          maxWidth: 1220,
          width: "100%",
          margin: "0 auto",
          padding: "clamp(16px, 3vw, 28px) clamp(14px, 3vw, 24px) 72px",
          display: "grid",
          gap: 28,
        }}
      >
        {/* ==================== CINEMATIC DARK STAGE HERO ==================== */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_SMOOTH}
          className="gs-dark-stage"
          style={{
            borderRadius: "clamp(20px, 3vw, 30px)",
            padding: "clamp(20px, 4vw, 48px)",
          }}
        >
          <div
            className="gs-aurora-orb"
            style={{
              width: 420,
              height: 420,
              top: -120,
              right: -80,
              background: `${activeDemo.primary}44`,
              transition: "background 600ms ease",
            }}
          />
          <div
            className="gs-aurora-orb"
            style={{
              width: 340,
              height: 340,
              bottom: -140,
              left: -60,
              background: `${activeDemo.accent}33`,
              animationDelay: "-5s",
              transition: "background 600ms ease",
            }}
          />

          <div className="gs-hero-grid">
            {/* Left Copy & CTAs */}
            <div style={{ display: "grid", gap: 18, minWidth: 0 }}>
              <span
                className="gs-badge"
                style={{
                  width: "fit-content",
                  maxWidth: "100%",
                  background: "rgba(255,255,255,0.08)",
                  borderColor: "rgba(255,255,255,0.16)",
                  color: "#e2e8f0",
                  whiteSpace: "normal",
                  lineHeight: 1.35,
                }}
              >
                <Sparkles size={13} style={{ color: activeDemo.accent, flexShrink: 0 }} />
                Un solo despliegue · Marca blanca real + Privacidad absoluta
              </span>

              <h1
                className="gs-gradient-text"
                style={{
                  margin: 0,
                  fontSize: "clamp(28px, 4.1vw, 48px)",
                  fontWeight: 800,
                  letterSpacing: "-0.035em",
                }}
              >
                Cada socio opera con su propia identidad, sus 2 negocios y cero fugas.
              </h1>

              <p
                style={{
                  margin: 0,
                  fontSize: "clamp(14px, 1.5vw, 16px)",
                  color: "rgba(226, 232, 240, 0.84)",
                  maxWidth: 560,
                }}
              >
                Unifica el <strong>Negocio Común</strong> y el <strong>Negocio Propio</strong> de
                cada socio en un panel personalizable al instante (colores WCAG AA, modo oscuro,
                dominio propio HTTPS y PWA instalable), protegido con aislamiento bancario{" "}
                <strong>PostgreSQL FORCE RLS</strong>.
              </p>

              <div className="gs-cta-row" style={{ paddingTop: 4 }}>
                <Link
                  href="/admin"
                  className="gs-btn"
                  style={{
                    background: "#ffffff",
                    color: "#090f1d",
                    boxShadow: "0 16px 34px -8px rgba(0, 0, 0, 0.55)",
                  }}
                >
                  <ShieldCheck size={17} />
                  Consola Administrador
                  <ArrowRight size={15} />
                </Link>
                <Link
                  href="/login"
                  className="gs-btn"
                  style={{
                    background: "rgba(255,255,255,0.1)",
                    color: "#f8fafc",
                    borderColor: "rgba(255,255,255,0.22)",
                  }}
                >
                  <LayoutDashboard size={17} />
                  Acceso de Socio
                </Link>
              </div>

              {/* Symmetrical 2x2 White-Label Switcher */}
              <div style={{ display: "grid", gap: 10, paddingTop: 6 }}>
                <span
                  style={{
                    fontSize: 11,
                    letterSpacing: "0.06em",
                    color: "rgba(203, 213, 225, 0.75)",
                    fontWeight: 700,
                  }}
                >
                  SIMULADOR DE MARCA BLANCA EN VIVO:
                </span>
                <div className="gs-demo-pills-grid">
                  {DEMO_BRANDS.map((b) => {
                    const active = b.id === activeDemo.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setActiveDemo(b)}
                        style={{
                          position: "relative",
                          padding: "9px 12px",
                          borderRadius: 12,
                          border: "1px solid rgba(255,255,255,0.14)",
                          background: "transparent",
                          color: active ? "#ffffff" : "rgba(226,232,240,0.75)",
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                          minWidth: 0,
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-demo-pill"
                            transition={SPRING_SNAPPY}
                            style={{
                              position: "absolute",
                              inset: 0,
                              borderRadius: 12,
                              background: "rgba(255,255,255,0.13)",
                              border: `1px solid ${b.primary}`,
                              zIndex: 0,
                            }}
                          />
                        )}
                        <span
                          style={{
                            position: "relative",
                            zIndex: 1,
                            width: 9,
                            height: 9,
                            borderRadius: 99,
                            background: b.primary,
                            boxShadow: `0 0 12px ${b.primary}`,
                            flexShrink: 0,
                          }}
                        />
                        <span
                          style={{
                            position: "relative",
                            zIndex: 1,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {b.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Live Mini-App Preview Window */}
            <div
              className="gs-float-slow"
              style={{
                minWidth: 0,
                borderRadius: 22,
                background: "rgba(15, 23, 42, 0.8)",
                border: "1px solid rgba(255,255,255,0.14)",
                backdropFilter: "blur(24px)",
                boxShadow: `0 28px 60px -16px rgba(0,0,0,0.75), 0 0 0 1px ${activeDemo.primary}34`,
                overflow: "hidden",
                transition: "box-shadow 400ms ease",
              }}
            >
              {/* Browser Chrome */}
              <div
                style={{
                  padding: "11px 14px",
                  borderBottom: "1px solid rgba(255,255,255,0.09)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 99, background: "#fb7185" }} />
                  <span style={{ width: 9, height: 9, borderRadius: 99, background: "#fbbf24" }} />
                  <span style={{ width: 9, height: 9, borderRadius: 99, background: "#34d399" }} />
                </div>
                <div
                  className="gs-mono"
                  style={{
                    fontSize: 11,
                    padding: "4px 10px",
                    borderRadius: 99,
                    background: "rgba(255,255,255,0.07)",
                    color: "#cbd5e1",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    minWidth: 0,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  <Lock size={10} style={{ color: "#34d399", flexShrink: 0 }} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                    {activeDemo.host}
                  </span>
                </div>
                <div style={{ display: "inline-flex", gap: 4, flexShrink: 0 }}>
                  {(["PEN", "USD"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDemoCurrency(c)}
                      style={{
                        padding: "3px 7px",
                        borderRadius: 6,
                        border: "none",
                        background:
                          demoCurrency === c ? activeDemo.primary : "rgba(255,255,255,0.08)",
                        color: "#ffffff",
                        fontSize: 10,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Preview Body */}
              <div style={{ padding: 20, display: "grid", gap: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <motion.div
                      key={activeDemo.id}
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={SPRING_SNAPPY}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: `linear-gradient(135deg, ${activeDemo.primary}, ${activeDemo.accent})`,
                        color: "#ffffff",
                        fontWeight: 800,
                        fontSize: 13,
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      {activeDemo.name.slice(0, 2).toUpperCase()}
                    </motion.div>
                    <div style={{ minWidth: 0 }}>
                      <strong
                        style={{
                          display: "block",
                          fontSize: 15,
                          color: "#ffffff",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {activeDemo.name}
                      </strong>
                      <span style={{ fontSize: 12, color: "#94a3b8" }}>
                        Consolidado Privado · 2 Áreas
                      </span>
                    </div>
                  </div>
                  <span
                    className="gs-badge"
                    style={{
                      background: `${activeDemo.primary}24`,
                      color: "#f8fafc",
                      borderColor: `${activeDemo.primary}55`,
                      flexShrink: 0,
                    }}
                  >
                    WCAG AA
                  </span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
                  <div
                    style={{
                      padding: 13,
                      borderRadius: 14,
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <small style={{ color: "#94a3b8", display: "block", fontSize: 11 }}>
                      Ingresos totales
                    </small>
                    <AnimatedMetric
                      value={activeDemo.ingresos}
                      formatter={fmtDemo}
                      style={{
                        fontSize: "clamp(17px, 2vw, 22px)",
                        fontWeight: 800,
                        color: "#ffffff",
                        display: "block",
                        marginTop: 4,
                      }}
                    />
                  </div>
                  <div
                    style={{
                      padding: 13,
                      borderRadius: 14,
                      background: "rgba(255,255,255,0.05)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <small style={{ color: "#94a3b8", display: "block", fontSize: 11 }}>
                      Ganancia neta
                    </small>
                    <AnimatedMetric
                      value={activeDemo.ganancia}
                      formatter={fmtDemo}
                      style={{
                        fontSize: "clamp(17px, 2vw, 22px)",
                        fontWeight: 800,
                        color: activeDemo.accent,
                        display: "block",
                        marginTop: 4,
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    padding: "13px 12px 8px",
                    borderRadius: 14,
                    background: "rgba(2, 6, 23, 0.45)",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      fontSize: 11,
                      color: "#94a3b8",
                      marginBottom: 6,
                    }}
                  >
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {activeDemo.comunLabel} + {activeDemo.propioLabel}
                    </span>
                    <span style={{ color: "#34d399", display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                      <TrendingUp size={12} /> +18.4 %
                    </span>
                  </div>
                  <svg viewBox="0 0 380 100" width="100%" height="90" style={{ display: "block", overflow: "visible" }}>
                    <defs>
                      <linearGradient id="heroChartGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={activeDemo.primary} stopOpacity="0.45" />
                        <stop offset="100%" stopColor={activeDemo.primary} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <AnimatePresence mode="wait">
                      <motion.g key={activeDemo.id}>
                        <motion.path
                          d={`${activeDemo.path} L 380 100 L 0 100 Z`}
                          fill="url(#heroChartGrad)"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.45 }}
                        />
                        <motion.path
                          d={activeDemo.path}
                          fill="none"
                          stroke={activeDemo.accent}
                          strokeWidth="3"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </motion.g>
                    </AnimatePresence>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* ==================== 3 LAUNCHPAD SPOTLIGHT CARDS ==================== */}
        <section
          aria-label="Accesos directos de la plataforma"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
            gap: 18,
          }}
        >
          {[
            {
              href: "/admin",
              step: "Paso 1 · Gobierno",
              title: "Consola del Administrador",
              desc: "Crea socios con sus 2 áreas vacías, suspende con revocación instantánea de sesiones y audita eventos. Cero acceso a cifras.",
              cta: "Abrir /admin",
              icon: ShieldCheck,
              tint: "var(--brand-soft)",
              ink: "var(--brand-primary)",
            },
            {
              href: "/login",
              step: "Paso 2 · Identidad",
              title: "Acceso por Subdominio",
              desc: "Cada socio inicia sesión en su propio host (ej. norte.localhost:3000/login) con rotación obligatoria de clave temporal.",
              cta: "Abrir /login",
              icon: Lock,
              tint: "var(--accent-soft)",
              ink: "var(--brand-accent)",
            },
            {
              href: "/dashboard",
              step: "Paso 3 · Operación",
              title: "Suite Multi-Área + Marca",
              desc: "Consolidado privado, Negocio Común, Negocio Propio, Catálogo, Estudio de Marca en vivo, ⌘K y exportación Excel/PDF.",
              cta: "Abrir /dashboard",
              icon: LayoutDashboard,
              tint: "var(--status-success-bg)",
              ink: "var(--status-success-ink)",
            },
          ].map((card, i) => {
            const Icon = card.icon;
            return (
              <Link key={card.href} href={card.href} style={{ textDecoration: "none", color: "inherit", minWidth: 0 }}>
                <SpotlightCard delay={i * 0.06} style={{ padding: 24, height: "100%" }}>
                  <div style={{ display: "grid", gap: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          width: 46,
                          height: 46,
                          borderRadius: 13,
                          background: card.tint,
                          color: card.ink,
                          display: "grid",
                          placeItems: "center",
                        }}
                      >
                        <Icon size={22} strokeWidth={1.85} />
                      </div>
                      <span className="gs-badge gs-badge-neutral">{card.step}</span>
                    </div>
                    <div>
                      <h2 style={{ margin: "0 0 6px", fontSize: 19 }}>{card.title}</h2>
                      <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>{card.desc}</p>
                    </div>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 14,
                        fontWeight: 700,
                        color: "var(--brand-primary)",
                      }}
                    >
                      {card.cta} <ArrowRight size={15} />
                    </span>
                  </div>
                </SpotlightCard>
              </Link>
            );
          })}
        </section>

        {/* ==================== BENTO ARCHITECTURE SHOWCASE ==================== */}
        <section
          aria-label="Capacidades empresariales verificadas"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
            gap: 16,
          }}
        >
          {[
            {
              icon: Lock,
              badge: "29 / 29 tablas",
              title: "Aislamiento Bancario FORCE RLS",
              desc: "PostgreSQL 17 aplica políticas forzadas por socio con rol app_user NOBYPASSRLS y bloqueo 42501 al Admin en las 22 tablas financieras.",
            },
            {
              icon: Palette,
              badge: "Tiempo real",
              title: "Marca Blanca Certificada WCAG AA",
              desc: "Cada socio edita nombre, colores, tipografía y modo oscuro con validación de contraste ≥ 4.5:1 sin tocar código ni afectar a otros.",
            },
            {
              icon: Coins,
              badge: "BCRP Oficial",
              title: "Multi-Moneda PEN / USD Exacta",
              desc: "Aritmética en céntimos enteros (bigint) sin errores de punto flotante y tipo de cambio congelado por cada operación.",
            },
            {
              icon: Globe,
              badge: "Caddy On-Demand",
              title: "Dominios Propios + PWA Offline-Safe",
              desc: "Subdominios gratis + dominios propios CNAME con HTTPS automático fail-closed y Service Worker Network-Only en /api/*.",
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <SpotlightCard key={item.title} delay={0.1 + idx * 0.04} style={{ padding: 20 }}>
                <div style={{ display: "grid", gap: 11 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Icon size={20} style={{ color: "var(--brand-primary)" }} />
                    <span className="gs-badge gs-badge-brand">{item.badge}</span>
                  </div>
                  <strong style={{ fontSize: 16, fontFamily: "var(--font-display)" }}>{item.title}</strong>
                  <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-muted)" }}>{item.desc}</p>
                </div>
              </SpotlightCard>
            );
          })}
        </section>

        {/* Architectural Footer */}
        <SpotlightCard interactive={false} delay={0.18} style={{ padding: "18px 22px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  color: "var(--text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                <Layers size={14} /> Monolito Modular ({registeredModules.length}):
              </span>
              {registeredModules.map((mod) => (
                <code
                  key={mod}
                  style={{
                    fontSize: 12,
                    padding: "4px 9px",
                    borderRadius: 8,
                    background: "var(--surface-bg)",
                    border: "1px solid var(--border-line)",
                  }}
                >
                  {mod}
                </code>
              ))}
            </div>
            <span className="gs-badge gs-badge-success">
              <CheckCircle2 size={13} /> 46 / 46 pruebas · 0 violaciones Clean Arch
            </span>
          </div>
        </SpotlightCard>
      </main>
    </div>
  );
}
