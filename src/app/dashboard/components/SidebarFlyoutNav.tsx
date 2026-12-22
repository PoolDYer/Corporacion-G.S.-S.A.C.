"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Briefcase,
  ChevronRight,
  Coins,
  CreditCard,
  Globe,
  Landmark,
  LayoutDashboard,
  LogOut,
  Package,
  PackagePlus,
  Palette,
  PieChart,
  Search,
  Settings2,
  ShoppingCart,
  Store,
  Target,
  Wallet,
  X,
} from "lucide-react";
import { useState, type ComponentType } from "react";
import { SPRING_SNAPPY } from "../../components/MotionPrimitives";

export type WorkspaceView =
  | "consolidado"
  | "comun:resumen"
  | "comun:productos"
  | "comun:ventas"
  | "comun:entradas"
  | "comun:financiamiento"
  | "comun:caja"
  | "comun:banco"
  | "comun:config"
  | "propio:resumen"
  | "propio:productos"
  | "propio:ingresos"
  | "propio:gastos"
  | "propio:presupuestos"
  | "propio:config"
  | "branding"
  | "dominios";

export interface SubMenuItem {
  readonly id: WorkspaceView;
  readonly label: string;
  readonly desc: string;
  readonly icon: ComponentType<{ size?: number; strokeWidth?: number }>;
}

export const COMUN_SUBMENUS: readonly SubMenuItem[] = [
  { id: "comun:resumen", label: "Resumen & Ganancias", desc: "KPIs día, semana y mes", icon: BarChart3 },
  { id: "comun:productos", label: "Productos & Stock", desc: "Catálogo, capital y alertas", icon: Package },
  { id: "comun:ventas", label: "Ventas & Pérdidas", desc: "Efectivo, Yape, mixto y mermas", icon: ShoppingCart },
  { id: "comun:entradas", label: "Control de Entrada", desc: "Lotes contado y crédito", icon: PackagePlus },
  { id: "comun:financiamiento", label: "Financiamiento", desc: "Saldos de crédito y abonos", icon: CreditCard },
  { id: "comun:caja", label: "Caja, Gastos & Entregas", desc: "Apertura, gastos y entregas", icon: Wallet },
  { id: "comun:banco", label: "Cuenta Corriente", desc: "Ingresos, retiros y acumulado", icon: Landmark },
  { id: "comun:config", label: "Configuración", desc: "Proveedor e interés propio", icon: Settings2 },
];

export const PROPIO_SUBMENUS: readonly SubMenuItem[] = [
  { id: "propio:resumen", label: "Resumen Ejecutivo", desc: "Márgenes y salud del negocio", icon: PieChart },
  { id: "propio:productos", label: "Productos & Kárdex", desc: "Inventario y costo promedio", icon: Package },
  { id: "propio:ingresos", label: "Ventas e Ingresos", desc: "Registro en PEN o USD", icon: ArrowUpCircle },
  { id: "propio:gastos", label: "Gastos & Categorías", desc: "Plantillas por rubro y egresos", icon: ArrowDownCircle },
  { id: "propio:presupuestos", label: "Presupuestos", desc: "Metas mensuales y alertas", icon: Target },
  { id: "propio:config", label: "Configuración", desc: "Nombre y rubro independiente", icon: Settings2 },
];

export function getViewTitle(
  view: WorkspaceView,
  comunName: string,
  propioName: string,
): { readonly title: string; readonly parent?: string } {
  if (view === "consolidado") return { title: "Reportes Consolidados" };
  if (view === "branding") return { title: "Estudio de Marca" };
  if (view === "dominios") return { title: "Dominios & App" };
  const comunItem = COMUN_SUBMENUS.find((i) => i.id === view);
  if (comunItem) return { title: comunItem.label, parent: comunName };
  const propioItem = PROPIO_SUBMENUS.find((i) => i.id === view);
  if (propioItem) return { title: propioItem.label, parent: propioName };
  return { title: "Panel de Gestión" };
}

export function SidebarFlyoutNav({
  view,
  onSelectView,
  brandName,
  hostLabel,
  activeLogoUrl,
  comunName,
  propioName,
  rateVenta,
  onOpenCmd,
  onLogout,
}: {
  readonly view: WorkspaceView;
  readonly onSelectView: (v: WorkspaceView) => void;
  readonly brandName: string;
  readonly hostLabel: string;
  readonly activeLogoUrl: string | null;
  readonly comunName: string;
  readonly propioName: string;
  readonly rateVenta: number;
  readonly onOpenCmd: () => void;
  readonly onLogout: () => void;
}) {
  const [openFlyout, setOpenFlyout] = useState<"COMUN" | "PROPIO" | null>(null);
  const [mobileSheet, setMobileSheet] = useState<"COMUN" | "PROPIO" | null>(null);

  const isComunActive = view.startsWith("comun:");
  const isPropioActive = view.startsWith("propio:");

  const activeComunSub = COMUN_SUBMENUS.find((s) => s.id === view);
  const activePropioSub = PROPIO_SUBMENUS.find((s) => s.id === view);

  function renderFlyoutGroup(
    group: "COMUN" | "PROPIO",
    label: string,
    Icon: ComponentType<{ size?: number; strokeWidth?: number }>,
    items: readonly SubMenuItem[],
    isActive: boolean,
    activeSub: SubMenuItem | undefined,
  ) {
    const isOpen = openFlyout === group;
    return (
      <div
        style={{ position: "relative" }}
        onMouseEnter={() => setOpenFlyout(group)}
        onMouseLeave={() => setOpenFlyout((cur) => (cur === group ? null : cur))}
      >
        <button
          type="button"
          className="gs-nav-btn"
          data-active={isActive}
          aria-expanded={isOpen}
          aria-haspopup="menu"
          onClick={() => setOpenFlyout((cur) => (cur === group ? null : group))}
          style={{ justifyContent: "space-between" }}
        >
          {isActive && (
            <motion.span
              layoutId="socio-sidebar-pill"
              transition={SPRING_SNAPPY}
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 12,
                background:
                  "linear-gradient(135deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 78%, var(--brand-accent)))",
                boxShadow: "var(--shadow-brand)",
                zIndex: -1,
              }}
            />
          )}
          <span style={{ display: "inline-flex", alignItems: "center", gap: 11, minWidth: 0 }}>
            <Icon size={18} strokeWidth={1.85} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {label}
            </span>
          </span>
          <ChevronRight
            size={15}
            style={{
              flexShrink: 0,
              opacity: 0.78,
              transform: isOpen ? "translateX(2px)" : "translateX(0)",
              transition: "transform 160ms ease",
            }}
          />
        </button>

        {/* Submódulo activo visible sutilmente debajo del área */}
        {isActive && activeSub && (
          <div
            style={{
              margin: "4px 0 4px 16px",
              padding: "4px 10px",
              borderLeft: "2px solid var(--brand-primary)",
              fontSize: 12,
              fontWeight: 600,
              color: "var(--brand-primary)",
            }}
          >
            {activeSub.label}
          </div>
        )}

        {/* Menú desplegable hacia la derecha (Flyout) */}
        <AnimatePresence>
          {isOpen && (
            <>
              <div className="gs-flyout-bridge" aria-hidden="true" />
              <motion.div
                role="menu"
                aria-label={`Submenú de ${label}`}
                initial={{ opacity: 0, x: -10, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -8, scale: 0.97 }}
                transition={SPRING_SNAPPY}
                className="gs-flyout-panel"
              >
                <div
                  style={{
                    padding: "6px 10px 10px",
                    borderBottom: "1px solid var(--border-line)",
                    marginBottom: 6,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <strong style={{ fontSize: 13 }}>{label}</strong>
                  <span className="gs-badge gs-badge-brand" style={{ fontSize: 10, padding: "3px 8px" }}>
                    {group === "COMUN" ? "Comercializadora" : "Rubro Libre"}
                  </span>
                </div>

                <div style={{ display: "grid", gap: 3 }}>
                  {items.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = view === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onSelectView(sub.id);
                          setOpenFlyout(null);
                        }}
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "9px 10px",
                          borderRadius: 11,
                          border: "none",
                          background: subActive ? "var(--brand-soft)" : "transparent",
                          color: subActive ? "var(--brand-primary)" : "var(--text-ink)",
                          cursor: "pointer",
                          textAlign: "left",
                          transition: "background-color 140ms ease",
                        }}
                        onMouseEnter={(e) => {
                          if (!subActive) e.currentTarget.style.background = "var(--surface-bg)";
                        }}
                        onMouseLeave={(e) => {
                          if (!subActive) e.currentTarget.style.background = "transparent";
                        }}
                      >
                        <div
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            background: subActive ? "var(--brand-primary)" : "var(--surface-bg)",
                            color: subActive ? "var(--brand-on-primary)" : "var(--text-muted)",
                            display: "grid",
                            placeItems: "center",
                            flexShrink: 0,
                          }}
                        >
                          <SubIcon size={15} strokeWidth={1.85} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: "block", fontSize: 13, fontWeight: 600 }}>
                            {sub.label}
                          </strong>
                          <span style={{ display: "block", fontSize: 11, color: "var(--text-muted)" }}>
                            {sub.desc}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="gs-sidebar" aria-label="Navegación principal del socio">
        <div style={{ display: "flex", alignItems: "center", gap: 11, padding: "4px 6px 20px" }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: activeLogoUrl
                ? "var(--surface-bg)"
                : "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
              border: activeLogoUrl
                ? "2px solid color-mix(in srgb, var(--brand-primary) 38%, var(--border-line))"
                : "none",
              color: "var(--brand-on-primary)",
              fontWeight: 800,
              fontSize: 15,
              display: "grid",
              placeItems: "center",
              boxShadow: activeLogoUrl ? "var(--shadow-sm)" : "var(--shadow-brand)",
              overflow: "hidden",
              padding: 0,
              flexShrink: 0,
            }}
          >
            {activeLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeLogoUrl}
                alt={`Logo ${brandName}`}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            ) : (
              brandName.slice(0, 2).toUpperCase()
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <strong
              style={{
                display: "block",
                fontSize: 15,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {brandName}
            </strong>
            <span
              className="gs-mono"
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                display: "block",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {hostLabel}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCmd}
          className="gs-cmd-trigger"
          style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Search size={14} /> Buscar o ejecutar...
          </span>
          <span className="gs-kbd">Ctrl K</span>
        </button>

        <nav style={{ display: "grid", gap: 5, flex: 1, alignContent: "start" }}>
          {/* 1. Reportes Consolidados */}
          <button
            type="button"
            className="gs-nav-btn"
            data-active={view === "consolidado"}
            onClick={() => onSelectView("consolidado")}
          >
            {view === "consolidado" && (
              <motion.span
                layoutId="socio-sidebar-pill"
                transition={SPRING_SNAPPY}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 12,
                  background:
                    "linear-gradient(135deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 78%, var(--brand-accent)))",
                  boxShadow: "var(--shadow-brand)",
                  zIndex: -1,
                }}
              />
            )}
            <LayoutDashboard size={18} strokeWidth={1.85} />
            <span>Reportes Consolidados</span>
          </button>

          <div
            style={{
              margin: "10px 10px 4px",
              fontSize: 10,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "var(--text-muted)",
            }}
          >
            Mis Áreas de Negocio
          </div>

          {/* 2. Negocio Común (Flyout derecha) */}
          {renderFlyoutGroup("COMUN", comunName, Store, COMUN_SUBMENUS, isComunActive, activeComunSub)}

          {/* 3. Negocio Propio (Flyout derecha) */}
          {renderFlyoutGroup("PROPIO", propioName, Briefcase, PROPIO_SUBMENUS, isPropioActive, activePropioSub)}

          <div
            style={{
              margin: "10px 10px 4px",
              fontSize: 10,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "var(--text-muted)",
            }}
          >
            Personalización
          </div>

          {/* 4. Estudio de Marca */}
          <button
            type="button"
            className="gs-nav-btn"
            data-active={view === "branding"}
            onClick={() => onSelectView("branding")}
          >
            {view === "branding" && (
              <motion.span
                layoutId="socio-sidebar-pill"
                transition={SPRING_SNAPPY}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 12,
                  background:
                    "linear-gradient(135deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 78%, var(--brand-accent)))",
                  boxShadow: "var(--shadow-brand)",
                  zIndex: -1,
                }}
              />
            )}
            <Palette size={18} strokeWidth={1.85} />
            <span>Estudio de Marca</span>
          </button>

          {/* 5. Dominios & App */}
          <button
            type="button"
            className="gs-nav-btn"
            data-active={view === "dominios"}
            onClick={() => onSelectView("dominios")}
          >
            {view === "dominios" && (
              <motion.span
                layoutId="socio-sidebar-pill"
                transition={SPRING_SNAPPY}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 12,
                  background:
                    "linear-gradient(135deg, var(--brand-primary), color-mix(in srgb, var(--brand-primary) 78%, var(--brand-accent)))",
                  boxShadow: "var(--shadow-brand)",
                  zIndex: -1,
                }}
              />
            )}
            <Globe size={18} strokeWidth={1.85} />
            <span>Dominios & App</span>
          </button>
        </nav>

        <div
          style={{
            marginTop: 18,
            paddingTop: 16,
            borderTop: "1px solid var(--border-line)",
            display: "grid",
            gap: 10,
          }}
        >
          <div
            style={{
              padding: "10px 12px",
              borderRadius: 12,
              background: "var(--surface-bg)",
              border: "1px solid var(--border-line)",
              fontSize: 12,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={{ color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Coins size={14} /> BCRP USD
            </span>
            <strong className="gs-tabular">S/ {rateVenta.toFixed(3)}</strong>
          </div>
          <button type="button" onClick={onLogout} className="gs-btn gs-btn-secondary gs-btn-sm" style={{ width: "100%" }}>
            <LogOut size={15} /> Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Mobile Floating Dock + Submenu Sheet */}
      <nav
        className="gs-mobile-only gs-glass"
        aria-label="Navegación móvil"
        style={{
          position: "fixed",
          left: 12,
          right: 12,
          bottom: "calc(12px + env(safe-area-inset-bottom))",
          zIndex: 60,
          borderRadius: 20,
          justifyContent: "space-around",
          padding: "7px 6px",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        {[
          { label: "Consolidado", icon: LayoutDashboard, active: view === "consolidado", onClick: () => { setMobileSheet(null); onSelectView("consolidado"); } },
          { label: "Común", icon: Store, active: isComunActive, onClick: () => setMobileSheet((s) => (s === "COMUN" ? null : "COMUN")) },
          { label: "Propio", icon: Briefcase, active: isPropioActive, onClick: () => setMobileSheet((s) => (s === "PROPIO" ? null : "PROPIO")) },
          { label: "Marca", icon: Palette, active: view === "branding", onClick: () => { setMobileSheet(null); onSelectView("branding"); } },
          { label: "Dominios", icon: Globe, active: view === "dominios", onClick: () => { setMobileSheet(null); onSelectView("dominios"); } },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              style={{
                display: "grid",
                justifyItems: "center",
                gap: 3,
                minWidth: 56,
                minHeight: 44,
                padding: "5px 6px",
                border: "none",
                borderRadius: 12,
                background: item.active ? "var(--brand-soft)" : "transparent",
                color: item.active ? "var(--brand-primary)" : "var(--text-muted)",
                fontSize: 11,
                fontWeight: item.active ? 700 : 500,
                cursor: "pointer",
              }}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Submenu Sheet */}
      <AnimatePresence>
        {mobileSheet && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="gs-scrim"
              onClick={() => setMobileSheet(null)}
            />
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={SPRING_SNAPPY}
              style={{
                position: "fixed",
                left: 12,
                right: 12,
                bottom: 84,
                zIndex: 1020,
                background: "var(--surface-card)",
                border: "1px solid var(--border-line)",
                borderRadius: 20,
                padding: 16,
                boxShadow: "var(--shadow-lg)",
                maxHeight: "65dvh",
                overflowY: "auto",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <strong style={{ fontSize: 16 }}>
                  {mobileSheet === "COMUN" ? comunName : propioName}
                </strong>
                <button type="button" onClick={() => setMobileSheet(null)} className="gs-btn gs-btn-ghost gs-btn-sm">
                  <X size={16} />
                </button>
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {(mobileSheet === "COMUN" ? COMUN_SUBMENUS : PROPIO_SUBMENUS).map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        onSelectView(sub.id);
                        setMobileSheet(null);
                      }}
                      className="gs-btn gs-btn-secondary"
                      style={{ justifyContent: "flex-start" }}
                    >
                      <SubIcon size={16} />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
