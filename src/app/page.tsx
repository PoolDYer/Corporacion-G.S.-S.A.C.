import {
  ArrowRight,
  Building2,
  Coins,
  Layers,
  LayoutDashboard,
  Lock,
  Palette,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { getComposition } from "../composition";

export default function HomePage() {
  const { registeredModules, clock } = getComposition();

  return (
    <main
      id="main-content"
      style={{
        maxWidth: 1160,
        margin: "0 auto",
        padding: "36px 24px 72px",
        display: "grid",
        gap: 36,
      }}
    >
      {/* Top Bar */}
      <header
        className="gs-animate-in"
        style={{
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
              width: 42,
              height: 42,
              borderRadius: 12,
              background:
                "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
              color: "#ffffff",
              display: "grid",
              placeItems: "center",
              boxShadow: "var(--shadow-brand)",
            }}
          >
            <Building2 size={21} strokeWidth={1.8} />
          </div>
          <div>
            <strong style={{ display: "block", fontSize: 16, fontFamily: "var(--font-display)" }}>
              Corporación G.S. S.A.C.
            </strong>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Plataforma Multi-Socio · Marca Blanca
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="gs-badge gs-badge-success">
            <span className="gs-pulse-dot" />
            Sistema operativo
          </span>
          <span className="gs-badge gs-badge-neutral gs-tabular">
            Lima · {clock.todayLimaIso()}
          </span>
        </div>
      </header>

      {/* Hero Banner */}
      <section
        className="gs-card gs-animate-in gs-stagger-1"
        style={{
          position: "relative",
          overflow: "hidden",
          padding: "clamp(28px, 4vw, 52px)",
          background:
            "radial-gradient(640px 360px at 88% 12%, color-mix(in srgb, var(--brand-accent) 26%, transparent), transparent 65%), linear-gradient(135deg, var(--brand-secondary) 0%, color-mix(in srgb, var(--brand-primary) 78%, #020617) 100%)",
          color: "#f8fafc",
          border: "none",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        <div style={{ maxWidth: 740, display: "grid", gap: 18 }}>
          <span
            className="gs-badge"
            style={{
              width: "fit-content",
              background: "rgba(255,255,255,0.12)",
              color: "#e2e8f0",
              borderColor: "rgba(255,255,255,0.18)",
            }}
          >
            <Sparkles size={14} strokeWidth={1.8} />
            Un solo sistema · Identidad propia y privacidad absoluta por socio
          </span>

          <h1
            style={{
              margin: 0,
              fontSize: "clamp(28px, 4vw, 44px)",
              fontWeight: 800,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            Gestión empresarial multi-área con marca blanca y aislamiento bancario
          </h1>

          <p
            style={{
              margin: 0,
              fontSize: 16,
              color: "rgba(241, 245, 249, 0.86)",
              maxWidth: 640,
            }}
          >
            Cada socio personaliza sus colores, tipografía, modo claro/oscuro, PWA instalable y
            dominio propio mientras gestiona de forma privada su{" "}
            <strong>Negocio Común</strong> y su <strong>Negocio Propio</strong> en Soles (PEN) y
            Dólares (USD).
          </p>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", paddingTop: 6 }}>
            <Link
              href="/admin"
              className="gs-btn"
              style={{
                background: "#ffffff",
                color: "#0f172a",
                boxShadow: "0 12px 24px -6px rgba(0,0,0,0.35)",
              }}
            >
              <ShieldCheck size={18} strokeWidth={1.8} />
              Abrir Consola Administrador
              <ArrowRight size={16} strokeWidth={2} />
            </Link>
            <Link
              href="/dashboard"
              className="gs-btn"
              style={{
                background: "rgba(255,255,255,0.12)",
                color: "#ffffff",
                borderColor: "rgba(255,255,255,0.25)",
              }}
            >
              <LayoutDashboard size={18} strokeWidth={1.8} />
              Ir al Panel del Socio
            </Link>
          </div>
        </div>
      </section>

      {/* Primary Access Cards */}
      <section
        aria-label="Accesos principales"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: 20,
        }}
      >
        <Link
          href="/admin"
          className="gs-card gs-card-hover gs-animate-in gs-stagger-2"
          style={{
            padding: 26,
            textDecoration: "none",
            color: "inherit",
            display: "grid",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 13,
                background: "var(--brand-soft)",
                color: "var(--brand-primary)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <ShieldCheck size={22} strokeWidth={1.8} />
            </div>
            <span className="gs-badge gs-badge-brand">Paso 1</span>
          </div>
          <div>
            <h2 style={{ margin: "0 0 6px", fontSize: 19 }}>Consola Administrador</h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
              Crea nuevos socios, desactiva o reactiva accesos al instante y restablece contraseñas.
              Cero acceso técnico a cifras financieras.
            </p>
          </div>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 14,
              fontWeight: 600,
              color: "var(--brand-primary)",
            }}
          >
            Ingresar a /admin <ArrowRight size={15} />
          </span>
        </Link>

        <Link
          href="/login"
          className="gs-card gs-card-hover gs-animate-in gs-stagger-3"
          style={{
            padding: 26,
            textDecoration: "none",
            color: "inherit",
            display: "grid",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 13,
                background: "var(--accent-soft)",
                color: "var(--brand-accent)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Lock size={22} strokeWidth={1.8} />
            </div>
            <span className="gs-badge gs-badge-neutral">Paso 2</span>
          </div>
          <div>
            <h2 style={{ margin: "0 0 6px", fontSize: 19 }}>Acceso de Socio</h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
              Accede desde el subdominio del socio (ej.{" "}
              <code style={{ fontSize: 12 }}>slug.localhost:3000/login</code>) o dominio propio con
              marca blanca activa.
            </p>
          </div>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 14,
              fontWeight: 600,
              color: "var(--brand-primary)",
            }}
          >
            Abrir /login <ArrowRight size={15} />
          </span>
        </Link>

        <Link
          href="/dashboard"
          className="gs-card gs-card-hover gs-animate-in gs-stagger-4"
          style={{
            padding: 26,
            textDecoration: "none",
            color: "inherit",
            display: "grid",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 13,
                background: "var(--status-success-bg)",
                color: "var(--status-success-ink)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <LayoutDashboard size={22} strokeWidth={1.8} />
            </div>
            <span className="gs-badge gs-badge-success">Paso 3</span>
          </div>
          <div>
            <h2 style={{ margin: "0 0 6px", fontSize: 19 }}>Suite Multi-Área</h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
              Negocio Común, Negocio Propio, Consolidado Individual, Estudio de Marca Blanca en vivo
              y exportaciones Excel/PDF.
            </p>
          </div>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 14,
              fontWeight: 600,
              color: "var(--brand-primary)",
            }}
          >
            Explorar /dashboard <ArrowRight size={15} />
          </span>
        </Link>
      </section>

      {/* Architectural Trust Grid */}
      <section
        className="gs-card gs-animate-in gs-stagger-5"
        style={{ padding: 28, display: "grid", gap: 22 }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div>
            <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>
              Arquitectura Empresarial Verificada
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
              Monolito Modular ({registeredModules.length} contextos acotados) · Clean Architecture
              · 0 violaciones de frontera
            </p>
          </div>
          <span className="gs-badge gs-badge-brand">46 / 46 pruebas · 91.4 % cobertura</span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
          }}
        >
          {[
            {
              icon: Lock,
              title: "FORCE RLS en 29 Tablas",
              desc: "Aislamiento forzoso en PostgreSQL; ningún socio ni el Admin ve cifras ajenas.",
            },
            {
              icon: Palette,
              title: "Marca Blanca WCAG AA",
              desc: "Colores, tipografías, modo claro/oscuro y dominios propios verificados en vivo.",
            },
            {
              icon: Coins,
              title: "PEN / USD + BCRP",
              desc: "Céntimos enteros exactos y tipo de cambio congelado por cada transacción.",
            },
            {
              icon: Smartphone,
              title: "PWA Instalable Segura",
              desc: "Manifest dinámico por dominio y política Network-Only en datos financieros.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: "var(--surface-bg)",
                  border: "1px solid var(--border-line)",
                  display: "grid",
                  gap: 8,
                }}
              >
                <Icon size={19} strokeWidth={1.8} style={{ color: "var(--brand-primary)" }} />
                <strong style={{ fontSize: 14 }}>{item.title}</strong>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{item.desc}</span>
              </div>
            );
          })}
        </div>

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
              letterSpacing: "0.05em",
              marginRight: 4,
            }}
          >
            <Layers size={14} /> Módulos:
          </span>
          {registeredModules.map((mod) => (
            <code
              key={mod}
              style={{
                fontSize: 12,
                padding: "4px 10px",
                borderRadius: 8,
                background: "var(--surface-bg)",
                border: "1px solid var(--border-line)",
                color: "var(--text-ink)",
              }}
            >
              {mod}
            </code>
          ))}
        </div>
      </section>
    </main>
  );
}
