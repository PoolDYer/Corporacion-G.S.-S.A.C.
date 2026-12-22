"use client";

import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  Check,
  CreditCard,
  Landmark,
  Loader2,
  Package,
  PackagePlus,
  Plus,
  Receipt,
  Search,
  Settings2,
  ShoppingCart,
  SlidersHorizontal,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { SPRING_SNAPPY, SPRING_SMOOTH, SpotlightCard } from "../../components/MotionPrimitives";
import type { WorkspaceView } from "./SidebarFlyoutNav";

export interface AreaItem {
  readonly id: string;
  readonly tipo: "COMUN" | "PROPIO";
  readonly motor: "COMERCIALIZADORA" | "GENERICO";
  readonly nombreVisible: string;
  readonly rubro: string;
  readonly proveedorDefecto: string;
  readonly interesCreditoBps: number;
  readonly monedaBase: "PEN" | "USD";
}

export interface ProductItem {
  readonly id: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly unidadMedida: string;
  readonly stock: number;
  readonly precioVentaPen: string;
  readonly precioCompraPen: string | null;
  readonly costoPromedioPen: string;
  readonly stockMinimo: number;
  readonly activo: boolean;
}

export interface CatalogMetricsItem {
  readonly capitalTotalPen: string;
  readonly inversionTotalPen: string;
  readonly gananciaProyectadaTotalPen: string;
  readonly inversionParcial: boolean;
}

export interface StockAlertItem {
  readonly id: string;
  readonly productId: string;
  readonly stockAlDisparar: number;
  readonly stockMinimo: number;
}

export interface BankWeekItem {
  readonly weekFrom: string;
  readonly weekTo: string;
  readonly subtotalIngresosPen: string;
  readonly subtotalRetirosPen: string;
  readonly totalSemanalPen: string;
  readonly totalAcumuladoPen: string;
}

export interface CommerceSummaryItem {
  readonly period: "day" | "week" | "month";
  readonly from: string;
  readonly to: string;
  readonly cash: {
    readonly efectivoCobradoPen: string;
    readonly totalCajaEjemploPen: string;
    readonly cajaNetaPen: string;
    readonly disponibleCajaPen: string;
  };
  readonly profits: {
    readonly totalVentasPen: string;
    readonly margenBrutoPen: string;
    readonly totalDescontadoPen: string;
    readonly gananciaNetaPen: string | null;
    readonly margenNetoPct: number | null;
    readonly pendienteVerificacionCostos: boolean;
  };
  readonly bankWeeks?: readonly BankWeekItem[];
}

export interface FinancingRow {
  readonly entradaId: string;
  readonly fecha: string;
  readonly proveedor: string;
  readonly deudaInicialPen: string;
  readonly pagadoTotalPen: string;
  readonly saldoPen: string;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
  if (centsStr === null || centsStr === undefined) return "Pendiente costos";
  return fmtAmount(Number(centsStr) / 100, currency, rateVenta);
}

export function CommerceCommonPanels({
  view,
  comunArea,
  products,
  catalogMetrics,
  stockAlerts,
  commercePeriod,
  onChangePeriod,
  commerceSummary,
  financingItems,
  displayCurrency,
  rateVenta,
  submitting,
  onNavigate,
  onRefreshComun,
  onOpenNewProduct,
  onOpenAdjustStock,
  onSaveArea,
  pushToast,
}: {
  readonly view: WorkspaceView;
  readonly comunArea: AreaItem;
  readonly products: readonly ProductItem[];
  readonly catalogMetrics: CatalogMetricsItem | null;
  readonly stockAlerts: readonly StockAlertItem[];
  readonly commercePeriod: "day" | "week" | "month";
  readonly onChangePeriod: (p: "day" | "week" | "month") => void;
  readonly commerceSummary: CommerceSummaryItem | null;
  readonly financingItems: readonly FinancingRow[];
  readonly displayCurrency: "PEN" | "USD";
  readonly rateVenta: number;
  readonly submitting: boolean;
  readonly onNavigate: (v: WorkspaceView) => void;
  readonly onRefreshComun: () => Promise<void>;
  readonly onOpenNewProduct: () => void;
  readonly onOpenAdjustStock: (p: ProductItem) => void;
  readonly onSaveArea: (area: AreaItem, payload: Record<string, unknown>) => Promise<void>;
  readonly pushToast: (kind: "success" | "danger", message: string) => void;
}) {
  const [busy, setBusy] = useState(false);

  // Productos búsqueda
  const [productSearch, setProductSearch] = useState("");
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.codigo.toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  // Ventas & Pérdidas
  const [saleProductId, setSaleProductId] = useState("");
  const [saleQty, setSaleQty] = useState("1");
  const [salePrice, setSalePrice] = useState("");
  const [saleMetodo, setSaleMetodo] = useState<
    "EFECTIVO" | "YAPE" | "TRANSFERENCIA" | "MIXTO" | "CREDITO"
  >("EFECTIVO");
  const [saleEfectivo, setSaleEfectivo] = useState("");
  const [saleDigital, setSaleDigital] = useState("0");
  const [saleDeuda, setSaleDeuda] = useState("0");
  const [saleDetalle, setSaleDetalle] = useState("");
  const [includeLoss, setIncludeLoss] = useState(false);
  const [lossProductId, setLossProductId] = useState("");
  const [lossQty, setLossQty] = useState("1");
  const [lossMotivo, setLossMotivo] = useState("");

  // Control de Entrada / Lote
  const [recProductId, setRecProductId] = useState("");
  const [recQty, setRecQty] = useState("10");
  const [recProveedor, setRecProveedor] = useState(comunArea.proveedorDefecto);
  const [recModalidad, setRecModalidad] = useState<"CONTADO" | "CREDITO">("CREDITO");
  const [recPagoInicial, setRecPagoInicial] = useState("0");

  // Financiamiento abono inline
  const [payEntradaId, setPayEntradaId] = useState<string | null>(null);
  const [payMonto, setPayMonto] = useState("");
  const [payDetalle, setPayDetalle] = useState("");

  // Caja, Gastos & Entregas
  const [openMonto, setOpenMonto] = useState("");
  const [expTipo, setExpTipo] = useState<"OPERATING" | "FIXED">("OPERATING");
  const [expDetalle, setExpDetalle] = useState("");
  const [expMonto, setExpMonto] = useState("");
  const [handEfectivo, setHandEfectivo] = useState("");
  const [handYape, setHandYape] = useState("0");
  const [handDetalle, setHandDetalle] = useState("");

  // Cuenta Corriente
  const [bankTipo, setBankTipo] = useState<"INCOME" | "WITHDRAWAL">("INCOME");
  const [bankDetalle, setBankDetalle] = useState("");
  const [bankMonto, setBankMonto] = useState("");

  // Configuración del área
  const [cfgName, setCfgName] = useState(comunArea.nombreVisible);
  const [cfgSupplier, setCfgSupplier] = useState(comunArea.proveedorDefecto);
  const [cfgInterest, setCfgInterest] = useState((comunArea.interesCreditoBps / 100).toString());

  async function submitSale(e: FormEvent) {
    e.preventDefault();
    if (!saleProductId) return;
    const qty = Number(saleQty);
    const unitPrice = Number(salePrice);
    const total = Number((qty * unitPrice).toFixed(2));
    const ef =
      saleMetodo === "EFECTIVO"
        ? total
        : saleMetodo === "MIXTO"
          ? Number(saleEfectivo) || 0
          : 0;
    const dig =
      saleMetodo === "YAPE" || saleMetodo === "TRANSFERENCIA"
        ? total
        : saleMetodo === "MIXTO"
          ? Number(saleDigital) || 0
          : 0;
    const deu =
      saleMetodo === "CREDITO"
        ? total
        : saleMetodo === "MIXTO"
          ? Number(saleDeuda) || 0
          : 0;

    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        areaId: comunArea.id,
        idempotencyKey: crypto.randomUUID(),
        fecha: todayIso(),
        detalle: saleDetalle || undefined,
        metodo: saleMetodo,
        efectivo: ef,
        digital: dig,
        deuda: deu,
        items: [{ productId: saleProductId, quantity: qty, unitPrice }],
      };
      if (includeLoss && lossProductId && lossMotivo.trim().length >= 2) {
        payload.losses = [
          {
            productId: lossProductId,
            quantity: Number(lossQty) || 1,
            motivo: lossMotivo.trim(),
          },
        ];
      }
      const res = await fetch("/api/commerce/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar la venta.");
        return;
      }
      setSaleDetalle("");
      setIncludeLoss(false);
      setLossMotivo("");
      pushToast("success", "Venta registrada con actualización inmediata de inventario y caja.");
      await onRefreshComun();
    } finally {
      setBusy(false);
    }
  }

  async function submitReceipt(e: FormEvent) {
    e.preventDefault();
    if (!recProductId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/commerce/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: comunArea.id,
          fecha: todayIso(),
          proveedor: recProveedor.trim() || undefined,
          modalidad: recModalidad,
          pagoInicial: Number(recPagoInicial) || 0,
          items: [{ productId: recProductId, quantity: Number(recQty) || 1 }],
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        interesBpsAplicado?: number;
      };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar la entrada de mercadería.");
        return;
      }
      setRecPagoInicial("0");
      pushToast(
        "success",
        recModalidad === "CREDITO"
          ? `Lote ingresado a crédito (${((json.interesBpsAplicado ?? 0) / 100).toFixed(2)} %).`
          : "Lote ingresado al contado y sumado al stock.",
      );
      await onRefreshComun();
    } finally {
      setBusy(false);
    }
  }

  async function submitFinancingPayment(e: FormEvent) {
    e.preventDefault();
    if (!payEntradaId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/commerce/financing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: comunArea.id,
          entradaId: payEntradaId,
          fecha: todayIso(),
          monto: Number(payMonto),
          detalle: payDetalle.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar el abono.");
        return;
      }
      setPayEntradaId(null);
      setPayMonto("");
      setPayDetalle("");
      pushToast("success", "Abono registrado y saldo de financiamiento actualizado.");
      await onRefreshComun();
    } finally {
      setBusy(false);
    }
  }

  async function submitOpening(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/commerce/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "opening",
          areaId: comunArea.id,
          fecha: todayIso(),
          monto: Number(openMonto) || 0,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar la apertura de caja.");
        return;
      }
      setOpenMonto("");
      pushToast("success", "Apertura diaria de caja registrada.");
      await onRefreshComun();
    } finally {
      setBusy(false);
    }
  }

  async function submitExpense(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/commerce/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: comunArea.id,
          fecha: todayIso(),
          tipo: expTipo,
          detalle: expDetalle.trim(),
          monto: Number(expMonto),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar el gasto.");
        return;
      }
      setExpDetalle("");
      setExpMonto("");
      pushToast(
        "success",
        expTipo === "OPERATING" ? "Gasto operativo registrado en caja." : "Gasto fijo registrado.",
      );
      await onRefreshComun();
    } finally {
      setBusy(false);
    }
  }

  async function submitHandoff(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/commerce/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "handoff",
          areaId: comunArea.id,
          fecha: todayIso(),
          efectivo: Number(handEfectivo) || 0,
          yape: Number(handYape) || 0,
          detalle: handDetalle.trim() || undefined,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar la entrega al dueño.");
        return;
      }
      setHandEfectivo("");
      setHandYape("0");
      setHandDetalle("");
      pushToast("success", "Entrega al dueño registrada correctamente.");
      await onRefreshComun();
    } finally {
      setBusy(false);
    }
  }

  async function submitBankMovement(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/commerce/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: comunArea.id,
          fecha: todayIso(),
          tipo: bankTipo,
          detalle: bankDetalle.trim(),
          monto: Number(bankMonto),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar el movimiento bancario.");
        return;
      }
      setBankDetalle("");
      setBankMonto("");
      pushToast("success", "Movimiento en cuenta corriente registrado.");
      await onRefreshComun();
    } finally {
      setBusy(false);
    }
  }

  const totalFinDeuda = financingItems.reduce((acc, i) => acc + Number(i.deudaInicialPen), 0);
  const totalFinPagado = financingItems.reduce((acc, i) => acc + Number(i.pagadoTotalPen), 0);
  const totalFinSaldo = financingItems.reduce((acc, i) => acc + Number(i.saldoPen), 0);

  return (
    <motion.div
      key={view}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={SPRING_SMOOTH}
      style={{ display: "grid", gap: 22 }}
    >
      {/* ==================== 1. RESUMEN & GANANCIAS ==================== */}
      {view === "comun:resumen" && (
        <>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div
              role="tablist"
              style={{
                display: "inline-flex",
                padding: 3,
                borderRadius: 12,
                background: "var(--surface-card)",
                border: "1px solid var(--border-line)",
              }}
            >
              {(
                [
                  { id: "day", label: "Hoy" },
                  { id: "week", label: "Semana (Lun–Dom)" },
                  { id: "month", label: "Mes" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={commercePeriod === p.id}
                  onClick={() => onChangePeriod(p.id)}
                  style={{
                    position: "relative",
                    padding: "7px 14px",
                    borderRadius: 9,
                    border: "none",
                    background: "transparent",
                    color: commercePeriod === p.id ? "var(--brand-on-primary)" : "var(--text-muted)",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {commercePeriod === p.id && (
                    <motion.span
                      layoutId="comun-period-pill"
                      transition={SPRING_SNAPPY}
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: 9,
                        background: "var(--brand-primary)",
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span style={{ position: "relative", zIndex: 1 }}>{p.label}</span>
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => onNavigate("comun:ventas")}
                className="gs-btn gs-btn-primary gs-btn-sm"
              >
                <ShoppingCart size={15} /> Nueva venta
              </button>
              <button
                type="button"
                onClick={() => onNavigate("comun:entradas")}
                className="gs-btn gs-btn-secondary gs-btn-sm"
              >
                <PackagePlus size={15} /> Nueva entrada
              </button>
              <button
                type="button"
                onClick={() => onNavigate("comun:caja")}
                className="gs-btn gs-btn-secondary gs-btn-sm"
              >
                <Wallet size={15} /> Caja y gastos
              </button>
            </div>
          </div>

          {commerceSummary && (
            <section
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 215px), 1fr))",
                gap: 16,
              }}
            >
              {[
                {
                  label: "Ventas Totales",
                  val: fmtCents(commerceSummary.profits.totalVentasPen, displayCurrency, rateVenta),
                  sub: `${commerceSummary.from} → ${commerceSummary.to}`,
                },
                {
                  label: "Disponible en Caja",
                  val: fmtCents(commerceSummary.cash.disponibleCajaPen, displayCurrency, rateVenta),
                  sub: `Efectivo cobrado: ${fmtCents(commerceSummary.cash.efectivoCobradoPen, displayCurrency, rateVenta)}`,
                },
                {
                  label: "Margen Bruto",
                  val: fmtCents(commerceSummary.profits.margenBrutoPen, displayCurrency, rateVenta),
                  sub: `Descontado (gastos + mermas): ${fmtCents(commerceSummary.profits.totalDescontadoPen, displayCurrency, rateVenta)}`,
                },
                {
                  label: "Ganancia Neta",
                  val: fmtCents(commerceSummary.profits.gananciaNetaPen, displayCurrency, rateVenta),
                  sub:
                    commerceSummary.profits.margenNetoPct !== null
                      ? `Margen neto: ${commerceSummary.profits.margenNetoPct.toFixed(1)} %`
                      : "Registra precio de compra en tus productos",
                },
              ].map((item, idx) => (
                <SpotlightCard key={item.label} delay={idx * 0.05} style={{ padding: 20 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>
                    {item.label}
                  </span>
                  <strong
                    className="gs-tabular"
                    style={{
                      display: "block",
                      fontSize: 25,
                      margin: "8px 0 4px",
                      fontFamily: "var(--font-display)",
                    }}
                  >
                    {item.val}
                  </strong>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{item.sub}</span>
                </SpotlightCard>
              ))}
            </section>
          )}

          {/* Accesos rápidos a módulos del Negocio Común */}
          <SpotlightCard interactive={false} style={{ padding: 22 }}>
            <div style={{ display: "grid", gap: 14 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17 }}>Módulos de {comunArea.nombreVisible}</h2>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Opera inventario, ventas, entradas de proveedor, créditos, caja y cuenta bancaria.
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))",
                  gap: 12,
                }}
              >
                {[
                  { id: "comun:productos" as const, title: "Productos & Stock", desc: `${products.length} productos activos`, icon: Package },
                  { id: "comun:ventas" as const, title: "Ventas & Pérdidas", desc: "Efectivo, Yape, mixto y mermas", icon: ShoppingCart },
                  { id: "comun:entradas" as const, title: "Control de Entrada", desc: `Proveedor: ${comunArea.proveedorDefecto}`, icon: PackagePlus },
                  { id: "comun:financiamiento" as const, title: "Financiamiento", desc: `Saldo pendiente: ${fmtAmount(totalFinSaldo / 100, displayCurrency, rateVenta)}`, icon: CreditCard },
                  { id: "comun:caja" as const, title: "Caja, Gastos & Entregas", desc: "Apertura, egresos y entrega al dueño", icon: Wallet },
                  { id: "comun:banco" as const, title: "Cuenta Corriente", desc: "Ingresos, retiros y acumulado semanal", icon: Landmark },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => onNavigate(card.id)}
                      style={{
                        padding: 16,
                        borderRadius: 14,
                        border: "1px solid var(--border-line)",
                        background: "var(--surface-bg)",
                        color: "var(--text-ink)",
                        textAlign: "left",
                        cursor: "pointer",
                        display: "grid",
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          background: "var(--brand-soft)",
                          color: "var(--brand-primary)",
                          display: "grid",
                          placeItems: "center",
                        }}
                      >
                        <Icon size={17} />
                      </div>
                      <strong style={{ fontSize: 14 }}>{card.title}</strong>
                      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{card.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </SpotlightCard>
        </>
      )}

      {/* ==================== 2. PRODUCTOS & STOCK (COMÚN) ==================== */}
      {view === "comun:productos" && (
        <>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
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
                placeholder="Buscar código o producto del negocio común..."
                className="gs-input"
                style={{ paddingLeft: 36, minHeight: 40, fontSize: 14 }}
              />
            </div>
            <button type="button" onClick={onOpenNewProduct} className="gs-btn gs-btn-primary gs-btn-sm">
              <Plus size={16} /> Nuevo producto
            </button>
          </div>

          {catalogMetrics && (
            <section
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
                gap: 14,
              }}
            >
              <SpotlightCard style={{ padding: 18 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                  CAPITAL PROYECTADO
                </span>
                <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6 }}>
                  {fmtCents(catalogMetrics.capitalTotalPen, displayCurrency, rateVenta)}
                </strong>
              </SpotlightCard>
              <SpotlightCard delay={0.05} style={{ padding: 18 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                  INVERSIÓN EN STOCK
                </span>
                <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6 }}>
                  {fmtCents(catalogMetrics.inversionTotalPen, displayCurrency, rateVenta)}
                </strong>
              </SpotlightCard>
              <SpotlightCard delay={0.1} style={{ padding: 18 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                  GANANCIA PROYECTADA
                </span>
                <strong
                  className="gs-tabular"
                  style={{ display: "block", fontSize: 23, marginTop: 6, color: "var(--brand-primary)" }}
                >
                  {fmtCents(catalogMetrics.gananciaProyectadaTotalPen, displayCurrency, rateVenta)}
                </strong>
              </SpotlightCard>
            </section>
          )}

          {stockAlerts.length > 0 && (
            <div className="gs-alert gs-alert-warning">
              <AlertTriangle size={18} style={{ flexShrink: 0 }} />
              <span>
                Tienes <strong>{stockAlerts.length}</strong> producto(s) por debajo del stock mínimo.
              </span>
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <SpotlightCard interactive={false} style={{ padding: "48px 20px", textAlign: "center" }}>
              <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
                <Package size={34} style={{ color: "var(--text-muted)", opacity: 0.7 }} />
                <strong style={{ fontSize: 17 }}>Aún no hay productos en {comunArea.nombreVisible}</strong>
                <span style={{ fontSize: 14, color: "var(--text-muted)", maxWidth: 420 }}>
                  Registra tus productos propios de esta comercializadora con sus precios de compra y venta.
                </span>
                <button type="button" onClick={onOpenNewProduct} className="gs-btn gs-btn-primary">
                  <Plus size={16} /> Crear primer producto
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
                    <th>Nivel de Stock</th>
                    <th>P. Venta</th>
                    <th>P. Compra</th>
                    <th style={{ textAlign: "right" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => {
                    const low = p.stock <= p.stockMinimo;
                    const ratio = Math.min(
                      100,
                      Math.round((p.stock / Math.max(1, p.stockMinimo * 3)) * 100),
                    );
                    return (
                      <tr key={p.id}>
                        <td className="gs-mono" style={{ fontWeight: 700 }}>
                          {p.codigo}
                        </td>
                        <td>
                          <strong>{p.nombre}</strong>
                          <small style={{ display: "block", color: "var(--text-muted)" }}>
                            Unidad: {p.unidadMedida} · Mínimo: {p.stockMinimo}
                          </small>
                        </td>
                        <td style={{ minWidth: 150 }}>
                          <div style={{ display: "grid", gap: 5 }}>
                            <span
                              className={
                                low
                                  ? "gs-badge gs-badge-warning gs-tabular"
                                  : "gs-badge gs-badge-success gs-tabular"
                              }
                              style={{ width: "fit-content" }}
                            >
                              {p.stock} {p.unidadMedida}
                            </span>
                            <div
                              style={{
                                height: 5,
                                borderRadius: 99,
                                background: "var(--surface-bg)",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  width: `${ratio}%`,
                                  height: "100%",
                                  background: low ? "#f59e0b" : "#10b981",
                                  borderRadius: 99,
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="gs-tabular" style={{ fontWeight: 700 }}>
                          {fmtCents(p.precioVentaPen, displayCurrency, rateVenta)}
                        </td>
                        <td className="gs-tabular" style={{ color: "var(--text-muted)" }}>
                          {p.precioCompraPen === null
                            ? "Sin costo"
                            : fmtCents(p.precioCompraPen, displayCurrency, rateVenta)}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            onClick={() => onOpenAdjustStock(p)}
                            className="gs-btn gs-btn-secondary gs-btn-sm"
                          >
                            <SlidersHorizontal size={14} /> Ajustar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ==================== 3. VENTAS & PÉRDIDAS ==================== */}
      {view === "comun:ventas" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
            gap: 20,
            alignItems: "start",
          }}
        >
          <SpotlightCard interactive={false} style={{ padding: 24 }}>
            <div style={{ display: "grid", gap: 16 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 19 }}>Registrar Venta y Mermas</h2>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Descuenta el stock automáticamente y registra cobros en efectivo, Yape, transferencia, mixto o crédito.
                </span>
              </div>

              {products.length === 0 ? (
                <div className="gs-alert gs-alert-warning">
                  <AlertTriangle size={18} />
                  <span>
                    Primero agrega tus productos en{" "}
                    <button
                      type="button"
                      onClick={() => onNavigate("comun:productos")}
                      style={{
                        background: "none",
                        border: "none",
                        color: "inherit",
                        fontWeight: 700,
                        textDecoration: "underline",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      Productos & Stock
                    </button>
                    .
                  </span>
                </div>
              ) : (
                <form onSubmit={submitSale} style={{ display: "grid", gap: 14 }}>
                  <div className="gs-field">
                    <label className="gs-label">Producto *</label>
                    <select
                      required
                      value={saleProductId}
                      onChange={(e) => {
                        const p = products.find((x) => x.id === e.target.value);
                        setSaleProductId(e.target.value);
                        if (p) setSalePrice((Number(p.precioVentaPen) / 100).toString());
                      }}
                      className="gs-select"
                    >
                      <option value="">Selecciona un producto...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.codigo} — {p.nombre} (Stock: {p.stock})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div className="gs-field">
                      <label className="gs-label">Cantidad *</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={saleQty}
                        onChange={(e) => setSaleQty(e.target.value)}
                        className="gs-input gs-tabular"
                      />
                    </div>
                    <div className="gs-field">
                      <label className="gs-label">Precio unitario (S/) *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={salePrice}
                        onChange={(e) => setSalePrice(e.target.value)}
                        className="gs-input gs-tabular"
                      />
                    </div>
                  </div>

                  <div className="gs-field">
                    <label className="gs-label">Método de pago</label>
                    <select
                      value={saleMetodo}
                      onChange={(e) => setSaleMetodo(e.target.value as typeof saleMetodo)}
                      className="gs-select"
                    >
                      <option value="EFECTIVO">Efectivo</option>
                      <option value="YAPE">Yape / Plin</option>
                      <option value="TRANSFERENCIA">Transferencia bancaria</option>
                      <option value="MIXTO">Mixto (Efectivo + Digital + Deuda)</option>
                      <option value="CREDITO">Crédito cliente</option>
                    </select>
                  </div>

                  {saleMetodo === "MIXTO" && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                      <div className="gs-field">
                        <label className="gs-label">Efectivo</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={saleEfectivo}
                          onChange={(e) => setSaleEfectivo(e.target.value)}
                          className="gs-input gs-tabular"
                        />
                      </div>
                      <div className="gs-field">
                        <label className="gs-label">Digital</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={saleDigital}
                          onChange={(e) => setSaleDigital(e.target.value)}
                          className="gs-input gs-tabular"
                        />
                      </div>
                      <div className="gs-field">
                        <label className="gs-label">Deuda</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={saleDeuda}
                          onChange={(e) => setSaleDeuda(e.target.value)}
                          className="gs-input gs-tabular"
                        />
                      </div>
                    </div>
                  )}

                  <div className="gs-field">
                    <label className="gs-label">Cliente / Detalle</label>
                    <input
                      value={saleDetalle}
                      onChange={(e) => setSaleDetalle(e.target.value)}
                      placeholder="Ej. Venta mostrador o nombre del cliente"
                      className="gs-input"
                    />
                  </div>

                  {/* Opción de pérdida / merma */}
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: "var(--surface-bg)",
                      border: "1px solid var(--border-line)",
                      display: "grid",
                      gap: 10,
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={includeLoss}
                        onChange={(e) => setIncludeLoss(e.target.checked)}
                      />
                      <TrendingDown size={15} /> Registrar pérdida o merma en esta operación
                    </label>
                    {includeLoss && (
                      <div style={{ display: "grid", gap: 10 }}>
                        <select
                          value={lossProductId}
                          onChange={(e) => setLossProductId(e.target.value)}
                          className="gs-select"
                        >
                          <option value="">Producto con merma...</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.codigo} — {p.nombre}
                            </option>
                          ))}
                        </select>
                        <div style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: 10 }}>
                          <input
                            type="number"
                            min="1"
                            value={lossQty}
                            onChange={(e) => setLossQty(e.target.value)}
                            placeholder="Cant."
                            className="gs-input gs-tabular"
                          />
                          <input
                            value={lossMotivo}
                            onChange={(e) => setLossMotivo(e.target.value)}
                            placeholder="Motivo (ej. rotura, vencimiento)"
                            className="gs-input"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      padding: "14px 16px",
                      borderRadius: 14,
                      background: "var(--brand-soft)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 700 }}>Total de la venta</span>
                    <strong className="gs-tabular" style={{ fontSize: 22, color: "var(--brand-primary)" }}>
                      S/ {((Number(saleQty) || 0) * (Number(salePrice) || 0)).toFixed(2)}
                    </strong>
                  </div>

                  <button type="submit" disabled={busy || submitting} className="gs-btn gs-btn-primary">
                    {busy ? <Loader2 size={16} className="gs-spin" /> : <ShoppingCart size={16} />}
                    Confirmar venta
                  </button>
                </form>
              )}
            </div>
          </SpotlightCard>

          {commerceSummary && (
            <SpotlightCard interactive={false} style={{ padding: 24 }}>
              <div style={{ display: "grid", gap: 16 }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Resumen del Período ({commerceSummary.from} → {commerceSummary.to})</h2>
                <div style={{ display: "grid", gap: 12 }}>
                  {[
                    { label: "Total ventas", val: fmtCents(commerceSummary.profits.totalVentasPen, displayCurrency, rateVenta) },
                    { label: "Efectivo cobrado", val: fmtCents(commerceSummary.cash.efectivoCobradoPen, displayCurrency, rateVenta) },
                    { label: "Margen bruto", val: fmtCents(commerceSummary.profits.margenBrutoPen, displayCurrency, rateVenta) },
                    { label: "Ganancia neta", val: fmtCents(commerceSummary.profits.gananciaNetaPen, displayCurrency, rateVenta) },
                  ].map((r) => (
                    <div
                      key={r.label}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "var(--surface-bg)",
                        border: "1px solid var(--border-line)",
                      }}
                    >
                      <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{r.label}</span>
                      <strong className="gs-tabular" style={{ fontSize: 16 }}>{r.val}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </SpotlightCard>
          )}
        </div>
      )}

      {/* ==================== 4. CONTROL DE ENTRADA ==================== */}
      {view === "comun:entradas" && (
        <SpotlightCard interactive={false} style={{ padding: 24, maxWidth: 680 }}>
          <div style={{ display: "grid", gap: 16 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 19 }}>Control de Entrada de Mercadería</h2>
              <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Ingresa lotes al contado o a crédito. Tasa configurada para créditos:{" "}
                <strong>{(comunArea.interesCreditoBps / 100).toFixed(2)} %</strong>.
              </span>
            </div>

            {products.length === 0 ? (
              <div className="gs-alert gs-alert-warning">
                <AlertTriangle size={18} />
                <span>Crea tus productos en Productos & Stock para registrar entradas.</span>
              </div>
            ) : (
              <form onSubmit={submitReceipt} style={{ display: "grid", gap: 14 }}>
                <div className="gs-field">
                  <label className="gs-label">Producto *</label>
                  <select
                    required
                    value={recProductId}
                    onChange={(e) => setRecProductId(e.target.value)}
                    className="gs-select"
                  >
                    <option value="">Selecciona un producto...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.codigo} — {p.nombre} (Stock actual: {p.stock})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))", gap: 12 }}>
                  <div className="gs-field">
                    <label className="gs-label">Cantidad ingresada *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={recQty}
                      onChange={(e) => setRecQty(e.target.value)}
                      className="gs-input gs-tabular"
                    />
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Modalidad</label>
                    <select
                      value={recModalidad}
                      onChange={(e) => setRecModalidad(e.target.value as "CONTADO" | "CREDITO")}
                      className="gs-select"
                    >
                      <option value="CREDITO">
                        Crédito ({(comunArea.interesCreditoBps / 100).toFixed(2)} %)
                      </option>
                      <option value="CONTADO">Contado (0 %)</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 12 }}>
                  <div className="gs-field">
                    <label className="gs-label">Proveedor</label>
                    <input
                      value={recProveedor}
                      onChange={(e) => setRecProveedor(e.target.value)}
                      placeholder={comunArea.proveedorDefecto}
                      className="gs-input"
                    />
                  </div>
                  {recModalidad === "CREDITO" && (
                    <div className="gs-field">
                      <label className="gs-label">Abono inicial (S/)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={recPagoInicial}
                        onChange={(e) => setRecPagoInicial(e.target.value)}
                        className="gs-input gs-tabular"
                      />
                    </div>
                  )}
                </div>

                <button type="submit" disabled={busy || submitting} className="gs-btn gs-btn-primary">
                  {busy ? <Loader2 size={16} className="gs-spin" /> : <PackagePlus size={16} />}
                  Registrar entrada de lote
                </button>
              </form>
            )}
          </div>
        </SpotlightCard>
      )}

      {/* ==================== 5. FINANCIAMIENTO ==================== */}
      {view === "comun:financiamiento" && (
        <>
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
              gap: 14,
            }}
          >
            <SpotlightCard style={{ padding: 18 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                DEUDA INICIAL TOTAL
              </span>
              <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6 }}>
                {fmtAmount(totalFinDeuda / 100, displayCurrency, rateVenta)}
              </strong>
            </SpotlightCard>
            <SpotlightCard delay={0.05} style={{ padding: 18 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                ABONADO ACUMULADO
              </span>
              <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6, color: "#10b981" }}>
                {fmtAmount(totalFinPagado / 100, displayCurrency, rateVenta)}
              </strong>
            </SpotlightCard>
            <SpotlightCard delay={0.1} style={{ padding: 18 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                SALDO PENDIENTE
              </span>
              <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6, color: "var(--brand-primary)" }}>
                {fmtAmount(totalFinSaldo / 100, displayCurrency, rateVenta)}
              </strong>
            </SpotlightCard>
          </section>

          {financingItems.length === 0 ? (
            <SpotlightCard interactive={false} style={{ padding: "44px 20px", textAlign: "center" }}>
              <div style={{ display: "grid", gap: 10, justifyItems: "center" }}>
                <CreditCard size={32} style={{ color: "var(--text-muted)", opacity: 0.7 }} />
                <strong style={{ fontSize: 16 }}>No tienes lotes financiados a crédito</strong>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Cuando registres una entrada en modalidad Crédito aparecerá aquí para controlar sus abonos.
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate("comun:entradas")}
                  className="gs-btn gs-btn-primary gs-btn-sm"
                >
                  Ir a Control de Entrada
                </button>
              </div>
            </SpotlightCard>
          ) : (
            <div className="gs-table-wrap">
              <table className="gs-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Proveedor</th>
                    <th>Deuda inicial</th>
                    <th>Pagado</th>
                    <th>Saldo pendiente</th>
                    <th style={{ textAlign: "right" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {financingItems.map((row) => {
                    const paidOff = Number(row.saldoPen) <= 0;
                    return (
                      <tr key={row.entradaId}>
                        <td className="gs-mono">{row.fecha}</td>
                        <td><strong>{row.proveedor}</strong></td>
                        <td className="gs-tabular">{fmtCents(row.deudaInicialPen, displayCurrency, rateVenta)}</td>
                        <td className="gs-tabular" style={{ color: "#10b981" }}>{fmtCents(row.pagadoTotalPen, displayCurrency, rateVenta)}</td>
                        <td className="gs-tabular" style={{ fontWeight: 700 }}>
                          <span className={paidOff ? "gs-badge gs-badge-success" : "gs-badge gs-badge-warning"}>
                            {paidOff ? "Cancelado" : fmtCents(row.saldoPen, displayCurrency, rateVenta)}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          {!paidOff && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayEntradaId(row.entradaId);
                                setPayMonto((Number(row.saldoPen) / 100).toFixed(2));
                              }}
                              className="gs-btn gs-btn-primary gs-btn-sm"
                            >
                              Registrar abono
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {payEntradaId && (
            <SpotlightCard interactive={false} style={{ padding: 20 }}>
              <form
                onSubmit={submitFinancingPayment}
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
                  gap: 12,
                  alignItems: "end",
                }}
              >
                <div className="gs-field">
                  <label className="gs-label">Monto del abono (S/) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={payMonto}
                    onChange={(e) => setPayMonto(e.target.value)}
                    className="gs-input gs-tabular"
                  />
                </div>
                <div className="gs-field">
                  <label className="gs-label">Detalle / Referencia</label>
                  <input
                    value={payDetalle}
                    onChange={(e) => setPayDetalle(e.target.value)}
                    placeholder="Ej. Transferencia parcial"
                    className="gs-input"
                  />
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" onClick={() => setPayEntradaId(null)} className="gs-btn gs-btn-secondary">
                    Cancelar
                  </button>
                  <button type="submit" disabled={busy} className="gs-btn gs-btn-primary">
                    {busy ? <Loader2 size={15} className="gs-spin" /> : <Check size={15} />}
                    Confirmar abono
                  </button>
                </div>
              </form>
            </SpotlightCard>
          )}
        </>
      )}

      {/* ==================== 6. CAJA, GASTOS & ENTREGAS ==================== */}
      {view === "comun:caja" && (
        <>
          {commerceSummary && (
            <section
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
                gap: 14,
              }}
            >
              <SpotlightCard style={{ padding: 18 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                  EFECTIVO COBRADO
                </span>
                <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6 }}>
                  {fmtCents(commerceSummary.cash.efectivoCobradoPen, displayCurrency, rateVenta)}
                </strong>
              </SpotlightCard>
              <SpotlightCard delay={0.05} style={{ padding: 18 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                  CAJA NETA
                </span>
                <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6 }}>
                  {fmtCents(commerceSummary.cash.cajaNetaPen, displayCurrency, rateVenta)}
                </strong>
              </SpotlightCard>
              <SpotlightCard delay={0.1} style={{ padding: 18 }}>
                <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                  DISPONIBLE EN CAJA
                </span>
                <strong
                  className="gs-tabular"
                  style={{ display: "block", fontSize: 23, marginTop: 6, color: "var(--brand-primary)" }}
                >
                  {fmtCents(commerceSummary.cash.disponibleCajaPen, displayCurrency, rateVenta)}
                </strong>
              </SpotlightCard>
            </section>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 290px), 1fr))",
              gap: 18,
            }}
          >
            {/* 1. Apertura diaria */}
            <SpotlightCard interactive={false} style={{ padding: 22 }}>
              <form onSubmit={submitOpening} style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Banknote size={20} style={{ color: "var(--brand-primary)" }} />
                  <h3 style={{ margin: 0, fontSize: 16 }}>Apertura Diaria de Caja</h3>
                </div>
                <div className="gs-field">
                  <label className="gs-label">Monto inicial de hoy (S/) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={openMonto}
                    onChange={(e) => setOpenMonto(e.target.value)}
                    placeholder="Ej. 200.00"
                    className="gs-input gs-tabular"
                  />
                </div>
                <button type="submit" disabled={busy} className="gs-btn gs-btn-secondary">
                  Guardar apertura
                </button>
              </form>
            </SpotlightCard>

            {/* 2. Gastos Operativos / Fijos */}
            <SpotlightCard interactive={false} style={{ padding: 22 }}>
              <form onSubmit={submitExpense} style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Receipt size={20} style={{ color: "var(--brand-primary)" }} />
                  <h3 style={{ margin: 0, fontSize: 16 }}>Registrar Gasto</h3>
                </div>
                <div className="gs-field">
                  <label className="gs-label">Tipo de gasto</label>
                  <select
                    value={expTipo}
                    onChange={(e) => setExpTipo(e.target.value as "OPERATING" | "FIXED")}
                    className="gs-select"
                  >
                    <option value="OPERATING">Gasto Operativo (movilidad, insumos...)</option>
                    <option value="FIXED">Gasto Fijo (alquiler, luz, personal...)</option>
                  </select>
                </div>
                <div className="gs-field">
                  <label className="gs-label">Detalle *</label>
                  <input
                    required
                    minLength={2}
                    value={expDetalle}
                    onChange={(e) => setExpDetalle(e.target.value)}
                    placeholder="Concepto del gasto"
                    className="gs-input"
                  />
                </div>
                <div className="gs-field">
                  <label className="gs-label">Monto (S/) *</label>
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
                <button type="submit" disabled={busy} className="gs-btn gs-btn-primary">
                  Registrar gasto
                </button>
              </form>
            </SpotlightCard>

            {/* 3. Entrega acumulada al dueño */}
            <SpotlightCard interactive={false} style={{ padding: 22 }}>
              <form onSubmit={submitHandoff} style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Wallet size={20} style={{ color: "var(--brand-primary)" }} />
                  <h3 style={{ margin: 0, fontSize: 16 }}>Entrega al Dueño</h3>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div className="gs-field">
                    <label className="gs-label">Efectivo (S/)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={handEfectivo}
                      onChange={(e) => setHandEfectivo(e.target.value)}
                      placeholder="0.00"
                      className="gs-input gs-tabular"
                    />
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Yape / Digital (S/)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={handYape}
                      onChange={(e) => setHandYape(e.target.value)}
                      placeholder="0.00"
                      className="gs-input gs-tabular"
                    />
                  </div>
                </div>
                <div className="gs-field">
                  <label className="gs-label">Observación</label>
                  <input
                    value={handDetalle}
                    onChange={(e) => setHandDetalle(e.target.value)}
                    placeholder="Nota opcional"
                    className="gs-input"
                  />
                </div>
                <button type="submit" disabled={busy} className="gs-btn gs-btn-secondary">
                  Registrar entrega
                </button>
              </form>
            </SpotlightCard>
          </div>
        </>
      )}

      {/* ==================== 7. CUENTA CORRIENTE ==================== */}
      {view === "comun:banco" && (
        <div style={{ display: "grid", gap: 20 }}>
          <SpotlightCard interactive={false} style={{ padding: 24 }}>
            <form
              onSubmit={submitBankMovement}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))",
                gap: 14,
                alignItems: "end",
              }}
            >
              <div className="gs-field">
                <label className="gs-label">Tipo de movimiento</label>
                <select
                  value={bankTipo}
                  onChange={(e) => setBankTipo(e.target.value as "INCOME" | "WITHDRAWAL")}
                  className="gs-select"
                >
                  <option value="INCOME">Ingreso / Depósito bancario</option>
                  <option value="WITHDRAWAL">Retiro / Pago bancario</option>
                </select>
              </div>
              <div className="gs-field">
                <label className="gs-label">Concepto *</label>
                <input
                  required
                  minLength={2}
                  value={bankDetalle}
                  onChange={(e) => setBankDetalle(e.target.value)}
                  placeholder="Ej. Depósito ventas semana"
                  className="gs-input"
                />
              </div>
              <div className="gs-field">
                <label className="gs-label">Monto (S/) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={bankMonto}
                  onChange={(e) => setBankMonto(e.target.value)}
                  className="gs-input gs-tabular"
                />
              </div>
              <button type="submit" disabled={busy} className="gs-btn gs-btn-primary">
                {bankTipo === "INCOME" ? <ArrowUpCircle size={16} /> : <ArrowDownCircle size={16} />}
                Registrar
              </button>
            </form>
          </SpotlightCard>

          <div className="gs-table-wrap">
            <table className="gs-table">
              <thead>
                <tr>
                  <th>Semana</th>
                  <th>Ingresos</th>
                  <th>Retiros</th>
                  <th>Total semanal</th>
                  <th>Acumulado</th>
                </tr>
              </thead>
              <tbody>
                {(commerceSummary?.bankWeeks ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
                      Aún no hay movimientos registrados en tu cuenta corriente.
                    </td>
                  </tr>
                ) : (
                  (commerceSummary?.bankWeeks ?? []).map((w) => (
                    <tr key={`${w.weekFrom}-${w.weekTo}`}>
                      <td className="gs-mono">{w.weekFrom} → {w.weekTo}</td>
                      <td className="gs-tabular" style={{ color: "#10b981" }}>
                        {fmtCents(w.subtotalIngresosPen, displayCurrency, rateVenta)}
                      </td>
                      <td className="gs-tabular" style={{ color: "#ef4444" }}>
                        {fmtCents(w.subtotalRetirosPen, displayCurrency, rateVenta)}
                      </td>
                      <td className="gs-tabular" style={{ fontWeight: 600 }}>
                        {fmtCents(w.totalSemanalPen, displayCurrency, rateVenta)}
                      </td>
                      <td className="gs-tabular" style={{ fontWeight: 700, color: "var(--brand-primary)" }}>
                        {fmtCents(w.totalAcumuladoPen, displayCurrency, rateVenta)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== 8. CONFIGURACIÓN DEL NEGOCIO COMÚN ==================== */}
      {view === "comun:config" && (
        <SpotlightCard interactive={false} style={{ padding: 24 }}>
          <div style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Settings2 size={20} style={{ color: "var(--brand-primary)" }} />
              <div>
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  Parámetros Independientes de {comunArea.nombreVisible}
                </h2>
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Personaliza tu nombre visible, proveedor habitual y tasa de interés de crédito sin afectar a otros socios.
                </span>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onSaveArea(comunArea, {
                  nombreVisible: cfgName,
                  proveedorDefecto: cfgSupplier,
                  interesCreditoPercent: Number(cfgInterest),
                });
              }}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
                gap: 14,
                alignItems: "end",
              }}
            >
              <div className="gs-field">
                <label htmlFor="comun-cfg-name" className="gs-label">Nombre visible</label>
                <input
                  id="comun-cfg-name"
                  required
                  value={cfgName}
                  onChange={(e) => setCfgName(e.target.value)}
                  className="gs-input"
                />
              </div>
              <div className="gs-field">
                <label htmlFor="comun-cfg-sup" className="gs-label">Proveedor por defecto</label>
                <input
                  id="comun-cfg-sup"
                  value={cfgSupplier}
                  onChange={(e) => setCfgSupplier(e.target.value)}
                  className="gs-input"
                />
              </div>
              <div className="gs-field">
                <label htmlFor="comun-cfg-int" className="gs-label">Interés crédito (%)</label>
                <input
                  id="comun-cfg-int"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={cfgInterest}
                  onChange={(e) => setCfgInterest(e.target.value)}
                  className="gs-input gs-tabular"
                />
              </div>
              <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                {submitting ? <Loader2 size={16} className="gs-spin" /> : <Check size={16} />}
                Guardar cambios
              </button>
            </form>
          </div>
        </SpotlightCard>
      )}
    </motion.div>
  );
}
