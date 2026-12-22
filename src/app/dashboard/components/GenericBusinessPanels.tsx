"use client";

import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  Check,
  CheckCircle2,
  Loader2,
  Package,
  PieChart,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Target,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { SPRING_SMOOTH, SpotlightCard } from "../../components/MotionPrimitives";
import type { AreaItem, CatalogMetricsItem, ProductItem, StockAlertItem } from "./CommerceCommonPanels";
import type { WorkspaceView } from "./SidebarFlyoutNav";

export interface GenericSummaryItem {
  readonly from: string;
  readonly to: string;
  readonly totalIngresosPen: string;
  readonly totalGastosPen: string;
  readonly gananciaNetaPen: string;
  readonly valorInventarioPen: string;
}

export interface CategoryItem {
  readonly id: string;
  readonly areaId: string;
  readonly tipo: "INGRESO" | "GASTO";
  readonly nombre: string;
  readonly activa: boolean;
}

export interface BudgetStatusItem {
  readonly categoriaId: string;
  readonly categoriaNombre: string;
  readonly presupuestoPen: string;
  readonly gastadoPen: string;
  readonly porcentaje: number;
  readonly nivel: "OK" | "WARNING_80" | "EXCEEDED_100";
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function currentYearMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function fmtAmount(penMajor: number, currency: "PEN" | "USD", rateVenta: number): string {
  const val = currency === "USD" && rateVenta > 0 ? penMajor / rateVenta : penMajor;
  const prefix = currency === "USD" ? "US$ " : "S/ ";
  return `${prefix}${val.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtCents(
  centsStr: string | null | undefined,
  currency: "PEN" | "USD",
  rateVenta: number,
): string {
  if (centsStr === null || centsStr === undefined) return "S/ 0.00";
  return fmtAmount(Number(centsStr) / 100, currency, rateVenta);
}

const RUBRO_LABELS: Record<string, string> = {
  comercio: "Comercio / Tienda",
  servicios: "Servicios Profesionales",
  restaurante: "Restaurante / Alimentos",
  transporte: "Transporte / Logística",
};

export function GenericBusinessPanels({
  view,
  propioArea,
  genericSummary,
  categories,
  rubroTemplates,
  products,
  catalogMetrics,
  stockAlerts,
  budgets,
  displayCurrency,
  rateVenta,
  submitting,
  onNavigate,
  onRefreshPropio,
  onOpenNewProduct,
  onOpenAdjustStock,
  onSaveArea,
  pushToast,
}: {
  readonly view: WorkspaceView;
  readonly propioArea: AreaItem;
  readonly genericSummary: GenericSummaryItem | null;
  readonly categories: readonly CategoryItem[];
  readonly rubroTemplates: readonly string[];
  readonly products: readonly ProductItem[];
  readonly catalogMetrics: CatalogMetricsItem | null;
  readonly stockAlerts: readonly StockAlertItem[];
  readonly budgets: readonly BudgetStatusItem[];
  readonly displayCurrency: "PEN" | "USD";
  readonly rateVenta: number;
  readonly submitting: boolean;
  readonly onNavigate: (v: WorkspaceView) => void;
  readonly onRefreshPropio: () => Promise<void>;
  readonly onOpenNewProduct: () => void;
  readonly onOpenAdjustStock: (p: ProductItem) => void;
  readonly onSaveArea: (area: AreaItem, payload: Record<string, unknown>) => Promise<void>;
  readonly pushToast: (kind: "success" | "danger", message: string) => void;
}) {
  const [busy, setBusy] = useState(false);

  // Productos búsqueda + Kárdex CPP
  const [productSearch, setProductSearch] = useState("");
  const [kardexProductId, setKardexProductId] = useState("");
  const [kardexTipo, setKardexTipo] = useState<"ENTRADA" | "SALIDA">("ENTRADA");
  const [kardexQty, setKardexQty] = useState("1");
  const [kardexCosto, setKardexCosto] = useState("");
  const [kardexDetalle, setKardexDetalle] = useState("");

  // Ingresos (PEN o USD)
  const [incCatId, setIncCatId] = useState("");
  const [incDetalle, setIncDetalle] = useState("");
  const [incMonto, setIncMonto] = useState("");
  const [incMoneda, setIncMoneda] = useState<"PEN" | "USD">("PEN");

  // Gastos & Categorías
  const [newCatTipo, setNewCatTipo] = useState<"INGRESO" | "GASTO">("GASTO");
  const [newCatName, setNewCatName] = useState("");
  const [expCatId, setExpCatId] = useState("");
  const [expDetalle, setExpDetalle] = useState("");
  const [expMonto, setExpMonto] = useState("");
  const [expMoneda, setExpMoneda] = useState<"PEN" | "USD">("PEN");

  // Presupuestos
  const [budCatId, setBudCatId] = useState("");
  const [budMonto, setBudMonto] = useState("");
  const [budPeriodo, setBudPeriodo] = useState(currentYearMonth());

  // Configuración del negocio propio
  const [cfgName, setCfgName] = useState(propioArea.nombreVisible);
  const [cfgRubro, setCfgRubro] = useState(propioArea.rubro);

  const ingresoCategories = useMemo(
    () => categories.filter((c) => c.tipo === "INGRESO" && c.activa),
    [categories],
  );
  const gastoCategories = useMemo(
    () => categories.filter((c) => c.tipo === "GASTO" && c.activa),
    [categories],
  );
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.codigo.toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  // Indicadores analíticos exclusivos del Negocio Propio (distintos al Negocio Común)
  const analytics = useMemo(() => {
    const ing = Number(genericSummary?.totalIngresosPen ?? "0") / 100;
    const gas = Number(genericSummary?.totalGastosPen ?? "0") / 100;
    const net = Number(genericSummary?.gananciaNetaPen ?? "0") / 100;
    const inv = Number(genericSummary?.valorInventarioPen ?? "0") / 100;
    const operatingMarginPct = ing > 0 ? (net / ing) * 100 : 0;
    const expenseRatioPct = ing > 0 ? Math.min(100, (gas / ing) * 100) : gas > 0 ? 100 : 0;
    return { ing, gas, net, inv, operatingMarginPct, expenseRatioPct };
  }, [genericSummary]);

  async function applyTemplate(rubroKey: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/generic/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "template",
          areaId: propioArea.id,
          rubroKey,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; created?: number };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo aplicar la plantilla.");
        return;
      }
      pushToast(
        "success",
        `Plantilla "${RUBRO_LABELS[rubroKey] ?? rubroKey}" aplicada (${json.created ?? 0} categorías listas).`,
      );
      await onRefreshPropio();
    } finally {
      setBusy(false);
    }
  }

  async function submitCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/generic/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          areaId: propioArea.id,
          tipo: newCatTipo,
          nombre: newCatName.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo crear la categoría.");
        return;
      }
      setNewCatName("");
      pushToast("success", `Categoría "${newCatName.trim()}" creada.`);
      await onRefreshPropio();
    } finally {
      setBusy(false);
    }
  }

  async function submitMovement(
    e: FormEvent,
    tipo: "INGRESO" | "GASTO",
    categoriaId: string,
    detalle: string,
    montoStr: string,
    moneda: "PEN" | "USD",
    reset: () => void,
  ) {
    e.preventDefault();
    if (!categoriaId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/generic/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: propioArea.id,
          fecha: todayIso(),
          tipo,
          categoriaId,
          detalle: detalle.trim(),
          monto: Number(montoStr),
          moneda,
          tipoCambio: moneda === "USD" ? rateVenta : 1,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar el movimiento.");
        return;
      }
      reset();
      pushToast(
        "success",
        tipo === "INGRESO"
          ? `Ingreso registrado en ${propioArea.nombreVisible}.`
          : `Gasto registrado en ${propioArea.nombreVisible}.`,
      );
      await onRefreshPropio();
    } finally {
      setBusy(false);
    }
  }

  async function submitKardex(e: FormEvent) {
    e.preventDefault();
    if (!kardexProductId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/generic/kardex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: propioArea.id,
          productoId: kardexProductId,
          fecha: todayIso(),
          tipo: kardexTipo,
          cantidad: Number(kardexQty) || 1,
          costoUnitario: Number(kardexCosto) || 0,
          detalle: kardexDetalle.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar el movimiento de Kárdex.");
        return;
      }
      setKardexDetalle("");
      pushToast("success", "Movimiento de Kárdex registrado y costo promedio actualizado.");
      await onRefreshPropio();
    } finally {
      setBusy(false);
    }
  }

  async function submitBudget(e: FormEvent) {
    e.preventDefault();
    if (!budCatId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: propioArea.id,
          categoriaId: budCatId,
          periodo: budPeriodo,
          monto: Number(budMonto),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo guardar el presupuesto.");
        return;
      }
      setBudMonto("");
      pushToast("success", "Presupuesto mensual guardado con alertas automáticas.");
      await onRefreshPropio();
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      key={view}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={SPRING_SMOOTH}
      style={{ display: "grid", gap: 22 }}
    >
      {/* ==================== 1. RESUMEN EJECUTIVO (ANÁLISIS PROPIO) ==================== */}
      {view === "propio:resumen" && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <span className="gs-badge gs-badge-brand">
                Rubro: {propioArea.rubro || "Libre / Independiente"}
              </span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => onNavigate("propio:ingresos")}
                className="gs-btn gs-btn-primary gs-btn-sm"
              >
                <ArrowUpCircle size={15} /> Registrar ingreso
              </button>
              <button
                type="button"
                onClick={() => onNavigate("propio:gastos")}
                className="gs-btn gs-btn-secondary gs-btn-sm"
              >
                <ArrowDownCircle size={15} /> Registrar gasto
              </button>
              <button
                type="button"
                onClick={() => onNavigate("propio:presupuestos")}
                className="gs-btn gs-btn-secondary gs-btn-sm"
              >
                <Target size={15} /> Presupuestos
              </button>
            </div>
          </div>

          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
              gap: 16,
            }}
          >
            <SpotlightCard style={{ padding: 20 }}>
              <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                Ingresos del Período
              </span>
              <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                {fmtCents(genericSummary?.totalIngresosPen, displayCurrency, rateVenta)}
              </strong>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {ingresoCategories.length} categorías de ingreso
              </span>
            </SpotlightCard>

            <SpotlightCard delay={0.05} style={{ padding: 20 }}>
              <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                Gastos del Período
              </span>
              <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                {fmtCents(genericSummary?.totalGastosPen, displayCurrency, rateVenta)}
              </strong>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {gastoCategories.length} categorías de gasto
              </span>
            </SpotlightCard>

            <SpotlightCard delay={0.1} style={{ padding: 20 }}>
              <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                Utilidad Operativa Neta
              </span>
              <strong
                className="gs-tabular"
                style={{ display: "block", fontSize: 25, marginTop: 8, color: "var(--brand-primary)" }}
              >
                {fmtCents(genericSummary?.gananciaNetaPen, displayCurrency, rateVenta)}
              </strong>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Margen operativo: <strong>{analytics.operatingMarginPct.toFixed(1)} %</strong>
              </span>
            </SpotlightCard>

            <SpotlightCard delay={0.15} style={{ padding: 20 }}>
              <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                Inventario Valorizado (CPP)
              </span>
              <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                {fmtCents(genericSummary?.valorInventarioPen, displayCurrency, rateVenta)}
              </strong>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {products.length} ítems en Kárdex propio
              </span>
            </SpotlightCard>
          </section>

          {/* Análisis de Salud Financiera (Exclusivo Negocio Propio) */}
          <SpotlightCard interactive={false} style={{ padding: 24 }}>
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <PieChart size={20} style={{ color: "var(--brand-primary)" }} />
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>Diagnóstico Financiero de {propioArea.nombreVisible}</h2>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                      Relación entre egresos e ingresos, presupuestos y rotación de tu giro independiente.
                    </span>
                  </div>
                </div>
                <span
                  className={
                    analytics.expenseRatioPct <= 70
                      ? "gs-badge gs-badge-success"
                      : analytics.expenseRatioPct <= 90
                        ? "gs-badge gs-badge-warning"
                        : "gs-badge gs-badge-danger"
                  }
                >
                  Ratio gasto/ingreso: {analytics.expenseRatioPct.toFixed(1)} %
                </span>
              </div>

              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)" }}>
                  <span>Eficiencia operativa (menor barra = mayor margen)</span>
                  <strong className="gs-tabular">{analytics.expenseRatioPct.toFixed(1)} % consumido</strong>
                </div>
                <div style={{ height: 12, borderRadius: 99, background: "var(--surface-bg)", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(2, analytics.expenseRatioPct))}%`,
                      height: "100%",
                      borderRadius: 99,
                      background:
                        analytics.expenseRatioPct <= 70
                          ? "#10b981"
                          : analytics.expenseRatioPct <= 90
                            ? "#f59e0b"
                            : "#ef4444",
                      transition: "width 320ms ease",
                    }}
                  />
                </div>
              </div>

              {budgets.length > 0 && (
                <div style={{ display: "grid", gap: 8, paddingTop: 6, borderTop: "1px solid var(--border-line)" }}>
                  <strong style={{ fontSize: 13 }}>Alertas de presupuesto activas este mes</strong>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {budgets.map((b) => (
                      <span
                        key={b.categoriaId}
                        className={
                          b.nivel === "EXCEEDED_100"
                            ? "gs-badge gs-badge-danger"
                            : b.nivel === "WARNING_80"
                              ? "gs-badge gs-badge-warning"
                              : "gs-badge gs-badge-success"
                        }
                      >
                        {b.categoriaNombre}: {b.porcentaje.toFixed(0)} %
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </SpotlightCard>
        </>
      )}

      {/* ==================== 2. PRODUCTOS & KÁRDEX (PROPIO) ==================== */}
      {view === "propio:productos" && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div style={{ position: "relative", minWidth: 240, flex: "1 1 260px", maxWidth: 420 }}>
              <Search
                size={15}
                style={{
                  position: "absolute",
                  left: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                }}
              />
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Buscar producto de tu negocio propio..."
                className="gs-input"
                style={{ paddingLeft: 36, minHeight: 40, fontSize: 14 }}
              />
            </div>
            <button type="button" onClick={onOpenNewProduct} className="gs-btn gs-btn-primary gs-btn-sm">
              <Plus size={16} /> Nuevo producto propio
            </button>
          </div>

          {catalogMetrics && (
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 14 }}>
              <SpotlightCard style={{ padding: 18 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>VALOR EN VENTA</span>
                <strong className="gs-tabular" style={{ display: "block", fontSize: 22, marginTop: 6 }}>
                  {fmtCents(catalogMetrics.capitalTotalPen, displayCurrency, rateVenta)}
                </strong>
              </SpotlightCard>
              <SpotlightCard delay={0.05} style={{ padding: 18 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>INVENTARIO KÁRDEX (CPP)</span>
                <strong className="gs-tabular" style={{ display: "block", fontSize: 22, marginTop: 6, color: "var(--brand-primary)" }}>
                  {fmtCents(genericSummary?.valorInventarioPen, displayCurrency, rateVenta)}
                </strong>
              </SpotlightCard>
            </section>
          )}

          {stockAlerts.length > 0 && (
            <div className="gs-alert gs-alert-warning">
              <AlertTriangle size={18} />
              <span>Tienes <strong>{stockAlerts.length}</strong> producto(s) con stock bajo.</span>
            </div>
          )}

          {/* Registro rápido de movimiento de Kárdex (Costo Promedio Ponderado) */}
          {products.length > 0 && (
            <SpotlightCard interactive={false} style={{ padding: 22 }}>
              <form
                onSubmit={submitKardex}
                style={{
                  display: "grid",
                  gap: 14,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Boxes size={19} style={{ color: "var(--brand-primary)" }} />
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16 }}>Movimiento de Kárdex (Costo Promedio Ponderado)</h3>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      Registra entradas o salidas de stock recalculando el costo promedio automáticamente.
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))",
                    gap: 12,
                    alignItems: "end",
                  }}
                >
                  <div className="gs-field">
                    <label className="gs-label">Producto *</label>
                    <select
                      required
                      value={kardexProductId}
                      onChange={(e) => {
                        const p = products.find((x) => x.id === e.target.value);
                        setKardexProductId(e.target.value);
                        if (p) setKardexCosto((Number(p.costoPromedioPen) / 100).toFixed(2));
                      }}
                      className="gs-select"
                    >
                      <option value="">Selecciona...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.codigo} — {p.nombre} ({p.stock})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Tipo</label>
                    <select
                      value={kardexTipo}
                      onChange={(e) => setKardexTipo(e.target.value as "ENTRADA" | "SALIDA")}
                      className="gs-select"
                    >
                      <option value="ENTRADA">Entrada (+ stock)</option>
                      <option value="SALIDA">Salida (- stock)</option>
                    </select>
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Cantidad *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={kardexQty}
                      onChange={(e) => setKardexQty(e.target.value)}
                      className="gs-input gs-tabular"
                    />
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Costo unit. (S/) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={kardexCosto}
                      onChange={(e) => setKardexCosto(e.target.value)}
                      className="gs-input gs-tabular"
                    />
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Detalle</label>
                    <input
                      value={kardexDetalle}
                      onChange={(e) => setKardexDetalle(e.target.value)}
                      placeholder="Nota opcional"
                      className="gs-input"
                    />
                  </div>
                  <button type="submit" disabled={busy} className="gs-btn gs-btn-primary">
                    {busy ? <Loader2 size={15} className="gs-spin" /> : <Check size={15} />}
                    Aplicar Kárdex
                  </button>
                </div>
              </form>
            </SpotlightCard>
          )}

          {filteredProducts.length === 0 ? (
            <SpotlightCard interactive={false} style={{ padding: "48px 20px", textAlign: "center" }}>
              <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
                <Package size={34} style={{ color: "var(--text-muted)", opacity: 0.7 }} />
                <strong style={{ fontSize: 17 }}>Catálogo propio vacío</strong>
                <span style={{ fontSize: 14, color: "var(--text-muted)", maxWidth: 420 }}>
                  Agrega los productos o servicios que vendes en {propioArea.nombreVisible} de forma 100 % independiente al negocio común.
                </span>
                <button type="button" onClick={onOpenNewProduct} className="gs-btn gs-btn-primary">
                  <Plus size={16} /> Crear primer producto propio
                </button>
              </div>
            </SpotlightCard>
          ) : (
            <div className="gs-table-wrap">
              <table className="gs-table">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Producto</th>
                    <th>Stock</th>
                    <th>Costo Promedio (CPP)</th>
                    <th>P. Venta</th>
                    <th style={{ textAlign: "right" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="gs-mono" style={{ fontWeight: 700 }}>{p.codigo}</td>
                      <td>
                        <strong>{p.nombre}</strong>
                        <small style={{ display: "block", color: "var(--text-muted)" }}>
                          {p.unidadMedida} · Mínimo: {p.stockMinimo}
                        </small>
                      </td>
                      <td>
                        <span
                          className={
                            p.stock <= p.stockMinimo
                              ? "gs-badge gs-badge-warning gs-tabular"
                              : "gs-badge gs-badge-success gs-tabular"
                          }
                        >
                          {p.stock} {p.unidadMedida}
                        </span>
                      </td>
                      <td className="gs-tabular">{fmtCents(p.costoPromedioPen, displayCurrency, rateVenta)}</td>
                      <td className="gs-tabular" style={{ fontWeight: 700 }}>{fmtCents(p.precioVentaPen, displayCurrency, rateVenta)}</td>
                      <td style={{ textAlign: "right" }}>
                        <button type="button" onClick={() => onOpenAdjustStock(p)} className="gs-btn gs-btn-secondary gs-btn-sm">
                          <SlidersHorizontal size={14} /> Ajustar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ==================== 3. VENTAS E INGRESOS (PROPIO) ==================== */}
      {view === "propio:ingresos" && (
        <SpotlightCard interactive={false} style={{ padding: 24, maxWidth: 680 }}>
          <div style={{ display: "grid", gap: 16 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 19 }}>Registrar Venta o Ingreso — {propioArea.nombreVisible}</h2>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Registra ingresos en Soles (PEN) o Dólares (USD) con conversión automática al tipo de cambio BCRP (S/ {rateVenta.toFixed(3)}).
              </span>
            </div>

            {ingresoCategories.length === 0 ? (
              <div className="gs-alert gs-alert-warning" style={{ flexWrap: "wrap", justifyContent: "space-between" }}>
                <span>Primero crea o carga una plantilla de categorías para clasificar tus ingresos.</span>
                <button
                  type="button"
                  onClick={() => onNavigate("propio:gastos")}
                  className="gs-btn gs-btn-primary gs-btn-sm"
                >
                  Configurar categorías
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) =>
                  void submitMovement(e, "INGRESO", incCatId, incDetalle, incMonto, incMoneda, () => {
                    setIncDetalle("");
                    setIncMonto("");
                  })
                }
                style={{ display: "grid", gap: 14 }}
              >
                <div className="gs-field">
                  <label className="gs-label">Categoría de ingreso *</label>
                  <select required value={incCatId} onChange={(e) => setIncCatId(e.target.value)} className="gs-select">
                    <option value="">Selecciona una categoría...</option>
                    {ingresoCategories.map((c) => (
                      <option key={c.id} value={c.id}>{c.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="gs-field">
                  <label className="gs-label">Concepto / Cliente *</label>
                  <input
                    required
                    minLength={2}
                    value={incDetalle}
                    onChange={(e) => setIncDetalle(e.target.value)}
                    placeholder="Ej. Servicio mensual, venta de mostrador..."
                    className="gs-input"
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 12 }}>
                  <div className="gs-field">
                    <label className="gs-label">Moneda</label>
                    <select value={incMoneda} onChange={(e) => setIncMoneda(e.target.value as "PEN" | "USD")} className="gs-select">
                      <option value="PEN">PEN (S/)</option>
                      <option value="USD">USD (US$)</option>
                    </select>
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Monto *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={incMonto}
                      onChange={(e) => setIncMonto(e.target.value)}
                      className="gs-input gs-tabular"
                    />
                  </div>
                </div>
                {incMoneda === "USD" && Number(incMonto) > 0 && (
                  <div className="gs-alert gs-alert-success">
                    Equivalente contable estimado: <strong>S/ {(Number(incMonto) * rateVenta).toFixed(2)}</strong>
                  </div>
                )}
                <button type="submit" disabled={busy} className="gs-btn gs-btn-primary">
                  {busy ? <Loader2 size={16} className="gs-spin" /> : <ArrowUpCircle size={16} />}
                  Guardar ingreso
                </button>
              </form>
            )}
          </div>
        </SpotlightCard>
      )}

      {/* ==================== 4. GASTOS & CATEGORÍAS (PROPIO) ==================== */}
      {view === "propio:gastos" && (
        <div style={{ display: "grid", gap: 20 }}>
          {/* Plantillas rápidas por rubro */}
          <SpotlightCard interactive={false} style={{ padding: 22 }}>
            <div style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Sparkles size={18} style={{ color: "var(--brand-primary)" }} />
                <h2 style={{ margin: 0, fontSize: 17 }}>Plantillas Rápidas de Categorías por Rubro</h2>
              </div>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Carga categorías sugeridas de ingresos y gastos con un solo clic, o crea las tuyas abajo.
              </span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {rubroTemplates.map((key) => (
                  <button
                    key={key}
                    type="button"
                    disabled={busy}
                    onClick={() => void applyTemplate(key)}
                    className="gs-btn gs-btn-secondary gs-btn-sm"
                  >
                    <Plus size={14} /> {RUBRO_LABELS[key] ?? key}
                  </button>
                ))}
              </div>
            </div>
          </SpotlightCard>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
              gap: 18,
              alignItems: "start",
            }}
          >
            {/* Registrar Gasto */}
            <SpotlightCard interactive={false} style={{ padding: 24 }}>
              <div style={{ display: "grid", gap: 14 }}>
                <h3 style={{ margin: 0, fontSize: 18 }}>Registrar Gasto</h3>
                {gastoCategories.length === 0 ? (
                  <div className="gs-alert gs-alert-warning">
                    <span>Aplica una plantilla arriba o crea una categoría de gasto a la derecha.</span>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) =>
                      void submitMovement(e, "GASTO", expCatId, expDetalle, expMonto, expMoneda, () => {
                        setExpDetalle("");
                        setExpMonto("");
                      })
                    }
                    style={{ display: "grid", gap: 12 }}
                  >
                    <div className="gs-field">
                      <label className="gs-label">Categoría de gasto *</label>
                      <select required value={expCatId} onChange={(e) => setExpCatId(e.target.value)} className="gs-select">
                        <option value="">Selecciona...</option>
                        {gastoCategories.map((c) => (
                          <option key={c.id} value={c.id}>{c.nombre}</option>
                        ))}
                      </select>
                    </div>
                    <div className="gs-field">
                      <label className="gs-label">Concepto *</label>
                      <input
                        required
                        minLength={2}
                        value={expDetalle}
                        onChange={(e) => setExpDetalle(e.target.value)}
                        placeholder="Ej. Alquiler, compra insumos, servicios..."
                        className="gs-input"
                      />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 10 }}>
                      <div className="gs-field">
                        <label className="gs-label">Moneda</label>
                        <select value={expMoneda} onChange={(e) => setExpMoneda(e.target.value as "PEN" | "USD")} className="gs-select">
                          <option value="PEN">PEN (S/)</option>
                          <option value="USD">USD (US$)</option>
                        </select>
                      </div>
                      <div className="gs-field">
                        <label className="gs-label">Monto *</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={expMonto}
                          onChange={(e) => setExpMonto(e.target.value)}
                          className="gs-input gs-tabular"
                        />
                      </div>
                    </div>
                    <button type="submit" disabled={busy} className="gs-btn gs-btn-primary">
                      {busy ? <Loader2 size={15} className="gs-spin" /> : <ArrowDownCircle size={15} />}
                      Guardar gasto
                    </button>
                  </form>
                )}
              </div>
            </SpotlightCard>

            {/* Crear Categoría Personalizada + Lista */}
            <SpotlightCard interactive={false} style={{ padding: 24 }}>
              <div style={{ display: "grid", gap: 16 }}>
                <h3 style={{ margin: 0, fontSize: 18 }}>Tus Categorías Personalizadas</h3>
                <form onSubmit={submitCreateCategory} style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 10 }}>
                    <select
                      value={newCatTipo}
                      onChange={(e) => setNewCatTipo(e.target.value as "INGRESO" | "GASTO")}
                      className="gs-select"
                    >
                      <option value="GASTO">Gasto</option>
                      <option value="INGRESO">Ingreso</option>
                    </select>
                    <input
                      required
                      minLength={2}
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Nombre de categoría"
                      className="gs-input"
                    />
                  </div>
                  <button type="submit" disabled={busy} className="gs-btn gs-btn-secondary gs-btn-sm">
                    <Tag size={14} /> Agregar categoría
                  </button>
                </form>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {categories.map((c) => (
                    <span
                      key={c.id}
                      className={c.tipo === "INGRESO" ? "gs-badge gs-badge-success" : "gs-badge gs-badge-neutral"}
                    >
                      {c.tipo === "INGRESO" ? "+" : "-"} {c.nombre}
                    </span>
                  ))}
                  {categories.length === 0 && (
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                      Sin categorías aún.
                    </span>
                  )}
                </div>
              </div>
            </SpotlightCard>
          </div>
        </div>
      )}

      {/* ==================== 5. PRESUPUESTOS ==================== */}
      {view === "propio:presupuestos" && (
        <div style={{ display: "grid", gap: 20 }}>
          <SpotlightCard interactive={false} style={{ padding: 24 }}>
            <div style={{ display: "grid", gap: 14 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 19 }}>Control de Presupuestos Mensuales</h2>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Define límites por categoría de gasto; el sistema te avisa al 80 % y al superar el 100 %.
                </span>
              </div>

              {gastoCategories.length === 0 ? (
                <div className="gs-alert gs-alert-warning">
                  <span>Crea categorías de gasto en Gastos & Categorías antes de definir presupuestos.</span>
                </div>
              ) : (
                <form
                  onSubmit={submitBudget}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
                    gap: 12,
                    alignItems: "end",
                  }}
                >
                  <div className="gs-field">
                    <label className="gs-label">Categoría de gasto *</label>
                    <select required value={budCatId} onChange={(e) => setBudCatId(e.target.value)} className="gs-select">
                      <option value="">Selecciona...</option>
                      {gastoCategories.map((c) => (
                        <option key={c.id} value={c.id}>{c.nombre}</option>
                      ))}
                    </select>
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Mes (AAAA-MM) *</label>
                    <input
                      type="month"
                      required
                      value={budPeriodo}
                      onChange={(e) => setBudPeriodo(e.target.value)}
                      className="gs-input gs-mono"
                    />
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Límite mensual (S/) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={budMonto}
                      onChange={(e) => setBudMonto(e.target.value)}
                      className="gs-input gs-tabular"
                    />
                  </div>
                  <button type="submit" disabled={busy} className="gs-btn gs-btn-primary">
                    <Target size={15} /> Guardar meta
                  </button>
                </form>
              )}
            </div>
          </SpotlightCard>

          <div style={{ display: "grid", gap: 12 }}>
            {budgets.length === 0 ? (
              <SpotlightCard interactive={false} style={{ padding: 36, textAlign: "center" }}>
                <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
                  Aún no has configurado presupuestos mensuales para este mes.
                </span>
              </SpotlightCard>
            ) : (
              budgets.map((b) => {
                const barColor =
                  b.nivel === "EXCEEDED_100"
                    ? "#ef4444"
                    : b.nivel === "WARNING_80"
                      ? "#f59e0b"
                      : "#10b981";
                return (
                  <SpotlightCard key={b.categoriaId} interactive={false} style={{ padding: 18 }}>
                    <div style={{ display: "grid", gap: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <strong>{b.categoriaNombre}</strong>
                          <span
                            className={
                              b.nivel === "EXCEEDED_100"
                                ? "gs-badge gs-badge-danger"
                                : b.nivel === "WARNING_80"
                                  ? "gs-badge gs-badge-warning"
                                  : "gs-badge gs-badge-success"
                            }
                          >
                            {b.nivel === "EXCEEDED_100" ? (
                              <>
                                <AlertTriangle size={12} /> Excedido ({b.porcentaje.toFixed(0)} %)
                              </>
                            ) : b.nivel === "WARNING_80" ? (
                              <>
                                <AlertTriangle size={12} /> Alerta ({b.porcentaje.toFixed(0)} %)
                              </>
                            ) : (
                              <>
                                <CheckCircle2 size={12} /> En meta ({b.porcentaje.toFixed(0)} %)
                              </>
                            )}
                          </span>
                        </div>
                        <span className="gs-tabular" style={{ fontSize: 13 }}>
                          <strong>{fmtCents(b.gastadoPen, displayCurrency, rateVenta)}</strong> /{" "}
                          {fmtCents(b.presupuestoPen, displayCurrency, rateVenta)}
                        </span>
                      </div>
                      <div style={{ height: 8, borderRadius: 99, background: "var(--surface-bg)", overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${Math.min(100, b.porcentaje)}%`,
                            height: "100%",
                            borderRadius: 99,
                            background: barColor,
                          }}
                        />
                      </div>
                    </div>
                  </SpotlightCard>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== 6. CONFIGURACIÓN DEL NEGOCIO PROPIO ==================== */}
      {view === "propio:config" && (
        <SpotlightCard interactive={false} style={{ padding: 24 }}>
          <div style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Settings2 size={20} style={{ color: "var(--brand-primary)" }} />
              <div>
                <h2 style={{ margin: 0, fontSize: 19 }}>Identidad y Rubro de tu Negocio Independiente</h2>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                  Rubro 100 % libre (restaurante, retail, servicios, logística, consultoría...).
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onSaveArea(propioArea, { nombreVisible: cfgName, rubro: cfgRubro });
              }}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
                gap: 14,
                alignItems: "end",
              }}
            >
              <div className="gs-field">
                <label htmlFor="propio-cfg-name" className="gs-label">Nombre comercial</label>
                <input
                  id="propio-cfg-name"
                  required
                  value={cfgName}
                  onChange={(e) => setCfgName(e.target.value)}
                  className="gs-input"
                />
              </div>
              <div className="gs-field">
                <label htmlFor="propio-cfg-rubro" className="gs-label">Rubro / Giro</label>
                <input
                  id="propio-cfg-rubro"
                  value={cfgRubro}
                  onChange={(e) => setCfgRubro(e.target.value)}
                  placeholder="Ej. Servicios, Restaurante..."
                  className="gs-input"
                />
              </div>
              <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                {submitting ? <Loader2 size={16} className="gs-spin" /> : <Check size={16} />}
                Guardar negocio propio
              </button>
            </form>
          </div>
        </SpotlightCard>
      )}
    </motion.div>
  );
}
