"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  Package,
  PackagePlus,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

type SectionKey =
  | "CONSOLIDADO"
  | "COMUN"
  | "CATALOGO"
  | "PROPIO"
  | "BRANDING"
  | "DOMINIOS";

interface ConsolidatedDto {
  readonly from: string;
  readonly to: string;
  readonly negocioComun: {
    readonly nombre: string;
    readonly ingresosPen: string;
    readonly gastosPen: string;
    readonly gananciaNetaPen: string | null;
  };
  readonly negocioPropio: {
    readonly nombre: string;
    readonly ingresosPen: string;
    readonly gastosPen: string;
    readonly gananciaNetaPen: string;
    readonly valorInventarioPen: string;
  };
  readonly consolidado: {
    readonly ingresosTotalesPen: string;
    readonly gastosTotalesPen: string;
    readonly gananciaConsolidadaPen: string | null;
  };
}

interface AreaDto {
  readonly id: string;
  readonly tipo: "COMUN" | "PROPIO";
  readonly motor: "COMERCIALIZADORA" | "GENERICO";
  readonly nombreVisible: string;
  readonly rubro: string;
  readonly proveedorDefecto: string;
  readonly interesCreditoBps: number;
  readonly monedaBase: "PEN" | "USD";
}

interface ProductDto {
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

interface CatalogMetricsDto {
  readonly capitalTotalPen: string;
  readonly inversionTotalPen: string;
  readonly gananciaProyectadaTotalPen: string;
  readonly inversionParcial: boolean;
}

interface StockAlertDto {
  readonly id: string;
  readonly productId: string;
  readonly stockAlDisparar: number;
  readonly stockMinimo: number;
}

interface CommerceSummaryDto {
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
}

interface BrandingDto {
  readonly nombrePanel: string;
  readonly colorPrimario: string;
  readonly colorSecundario: string;
  readonly colorAcento: string;
  readonly tipografia: string;
  readonly modo: "light" | "dark";
}

interface PresetDto {
  readonly id: string;
  readonly nombre: string;
  readonly colorPrimario: string;
  readonly colorSecundario: string;
  readonly colorAcento: string;
  readonly modo: "light" | "dark";
}

interface DomainDto {
  readonly id: string;
  readonly host: string;
  readonly tipo: "SUBDOMINIO" | "PROPIO";
  readonly verificado: boolean;
  readonly verificadoEn: string | null;
}

interface ToastItem {
  readonly id: number;
  readonly kind: "success" | "danger";
  readonly message: string;
}

const FONT_OPTIONS = ["system-ui", "Inter", "Plus Jakarta Sans", "DM Sans", "Roboto"] as const;

function parseCents(centsStr: string | null | undefined): number {
  if (!centsStr) return 0;
  return Number(centsStr) / 100;
}

function fmtMoney(
  centsStr: string | null | undefined,
  currency: "PEN" | "USD",
  rateVenta: number,
): string {
  if (centsStr === null || centsStr === undefined) return "Pendiente costos";
  const pen = Number(centsStr) / 100;
  const val = currency === "USD" && rateVenta > 0 ? pen / rateVenta : pen;
  const prefix = currency === "USD" ? "US$ " : "S/ ";
  return `${prefix}${val.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function applyLiveBrandToDocument(brand: BrandingDto) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", brand.modo);
  root.style.setProperty("--brand-primary", brand.colorPrimario);
  root.style.setProperty("--brand-secondary", brand.colorSecundario);
  root.style.setProperty("--brand-accent", brand.colorAcento);
  root.style.setProperty("--surface-bg", brand.modo === "dark" ? "#070c18" : "#f4f6fb");
  root.style.setProperty("--surface-card", brand.modo === "dark" ? "#0f172a" : "#ffffff");
  root.style.setProperty("--text-ink", brand.modo === "dark" ? "#f8fafc" : "#0f172a");
  root.style.setProperty("--text-muted", brand.modo === "dark" ? "#94a3b8" : "#475569");
  root.style.setProperty("--border-line", brand.modo === "dark" ? "#1e293b" : "#e2e8f0");
}

function todayIsoLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function SocioWorkspace() {
  const [section, setSection] = useState<SectionKey>("CONSOLIDADO");
  const [displayCurrency, setDisplayCurrency] = useState<"PEN" | "USD">("PEN");
  const [hostLabel, setHostLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Core Data
  const [consolidated, setConsolidated] = useState<ConsolidatedDto | null>(null);
  const [areas, setAreas] = useState<AreaDto[]>([]);
  const [rateVenta, setRateVenta] = useState<number>(3.75);
  const [rateDate, setRateDate] = useState<string>("");

  // Commerce Common State
  const [commercePeriod, setCommercePeriod] = useState<"day" | "week" | "month">("month");
  const [commerceSummary, setCommerceSummary] = useState<CommerceSummaryDto | null>(null);

  // Catalog State
  const [catalogAreaTipo, setCatalogAreaTipo] = useState<"COMUN" | "PROPIO">("COMUN");
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [catalogMetrics, setCatalogMetrics] = useState<CatalogMetricsDto | null>(null);
  const [stockAlerts, setStockAlerts] = useState<StockAlertDto[]>([]);
  const [productSearch, setProductSearch] = useState("");

  // Branding State
  const [brand, setBrand] = useState<BrandingDto>({
    nombrePanel: "Mi Panel Empresarial",
    colorPrimario: "#1d4ed8",
    colorSecundario: "#0f172a",
    colorAcento: "#0ea5e9",
    tipografia: "Plus Jakarta Sans",
    modo: "light",
  });
  const [presets, setPresets] = useState<PresetDto[]>([]);
  const [lastContrast, setLastContrast] = useState<number | null>(null);

  // Domains State
  const [domains, setDomains] = useState<DomainDto[]>([]);
  const [cnameTarget, setCnameTarget] = useState("");
  const [newDomainHost, setNewDomainHost] = useState("");
  const [copiedCname, setCopiedCname] = useState(false);

  // Area Config Editable Forms
  const [comunName, setComunName] = useState("");
  const [comunSupplier, setComunSupplier] = useState("");
  const [comunInterest, setComunInterest] = useState("2");
  const [propioName, setPropioName] = useState("");
  const [propioRubro, setPropioRubro] = useState("");

  // Modals: Product, Stock Adjust, Sale, Receipt
  const [showProductModal, setShowProductModal] = useState(false);
  const [prodCodigo, setProdCodigo] = useState("");
  const [prodNombre, setProdNombre] = useState("");
  const [prodUnidad, setProdUnidad] = useState("UND");
  const [prodStock, setProdStock] = useState("10");
  const [prodVenta, setProdVenta] = useState("50");
  const [prodCompra, setProdCompra] = useState("30");
  const [prodMin, setProdMin] = useState("5");

  const [adjustTarget, setAdjustTarget] = useState<ProductDto | null>(null);
  const [adjustNewStock, setAdjustNewStock] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const [showSaleModal, setShowSaleModal] = useState(false);
  const [saleProductId, setSaleProductId] = useState("");
  const [saleQty, setSaleQty] = useState("1");
  const [salePrice, setSalePrice] = useState("");
  const [saleMetodo, setSaleMetodo] = useState<"EFECTIVO" | "YAPE" | "TRANSFERENCIA" | "MIXTO" | "CREDITO">("EFECTIVO");
  const [saleEfectivo, setSaleEfectivo] = useState("");
  const [saleDigital, setSaleDigital] = useState("0");
  const [saleDeuda, setSaleDeuda] = useState("0");
  const [saleDetalle, setSaleDetalle] = useState("");

  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [recProductId, setRecProductId] = useState("");
  const [recQty, setRecQty] = useState("10");
  const [recModalidad, setRecModalidad] = useState<"CONTADO" | "CREDITO">("CREDITO");
  const [recPagoInicial, setRecPagoInicial] = useState("0");

  const comunArea = useMemo(() => areas.find((a) => a.tipo === "COMUN") ?? null, [areas]);
  const propioArea = useMemo(() => areas.find((a) => a.tipo === "PROPIO") ?? null, [areas]);
  const activeCatalogArea = catalogAreaTipo === "COMUN" ? comunArea : propioArea;

  function pushToast(kind: "success" | "danger", message: string) {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }

  const loadCatalog = useCallback(async (areaId: string) => {
    const res = await fetch(`/api/catalog/products?areaId=${encodeURIComponent(areaId)}`);
    if (!res.ok) return;
    const json = (await res.json()) as {
      products: ProductDto[];
      metrics: CatalogMetricsDto;
      alerts: StockAlertDto[];
    };
    setProducts(json.products);
    setCatalogMetrics(json.metrics);
    setStockAlerts(json.alerts);
  }, []);

  const loadCommerceSummary = useCallback(async (areaId: string, period: "day" | "week" | "month") => {
    const res = await fetch(
      `/api/commerce/summary?areaId=${encodeURIComponent(areaId)}&period=${period}`,
    );
    if (!res.ok) return;
    setCommerceSummary((await res.json()) as CommerceSummaryDto);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const consRes = await fetch("/api/consolidated");
      if (consRes.status === 401) {
        window.location.href = "/login";
        return;
      }
      const consJson = (await consRes.json().catch(() => ({}))) as ConsolidatedDto & {
        error?: string;
        code?: string;
      };
      if (!consRes.ok) {
        if (consJson.code === "SOCIO_SUSPENDED") {
          window.location.href = "/suspendido";
          return;
        }
        if (consJson.code === "PASSWORD_CHANGE_REQUIRED") {
          window.location.href = "/login";
          return;
        }
        setError(consJson.error ?? "No se pudo cargar tu espacio privado.");
        return;
      }
      setConsolidated(consJson);

      const [areasRes, brandRes, domRes, rateRes] = await Promise.all([
        fetch("/api/areas"),
        fetch("/api/branding"),
        fetch("/api/domains"),
        fetch("/api/currency/rate"),
      ]);

      if (areasRes.ok) {
        const aJson = (await areasRes.json()) as { areas: AreaDto[] };
        setAreas(aJson.areas);
        const cArea = aJson.areas.find((a) => a.tipo === "COMUN");
        const pArea = aJson.areas.find((a) => a.tipo === "PROPIO");
        if (cArea) {
          setComunName(cArea.nombreVisible);
          setComunSupplier(cArea.proveedorDefecto);
          setComunInterest((cArea.interesCreditoBps / 100).toString());
          await Promise.all([
            loadCatalog(cArea.id),
            loadCommerceSummary(cArea.id, "month"),
          ]);
        }
        if (pArea) {
          setPropioName(pArea.nombreVisible);
          setPropioRubro(pArea.rubro);
        }
      }

      if (brandRes.ok) {
        const bJson = (await brandRes.json()) as { brand: BrandingDto | null; presets: PresetDto[] };
        if (bJson.brand) {
          setBrand(bJson.brand);
          applyLiveBrandToDocument(bJson.brand);
        }
        setPresets(bJson.presets ?? []);
      }

      if (domRes.ok) {
        const dJson = (await domRes.json()) as { domains: DomainDto[]; cnameTarget: string };
        setDomains(dJson.domains ?? []);
        setCnameTarget(dJson.cnameTarget ?? "");
      }

      if (rateRes.ok) {
        const rJson = (await rateRes.json()) as {
          dateLima: string;
          rate: { venta: number; fecha: string } | null;
        };
        setRateDate(rJson.rate?.fecha ?? rJson.dateLima);
        if (rJson.rate?.venta) setRateVenta(rJson.rate.venta);
      }
    } finally {
      setLoading(false);
    }
  }, [loadCatalog, loadCommerceSummary]);

  useEffect(() => {
    setHostLabel(window.location.host);
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (activeCatalogArea) {
      void loadCatalog(activeCatalogArea.id);
    }
  }, [activeCatalogArea, loadCatalog]);

  useEffect(() => {
    if (comunArea) {
      void loadCommerceSummary(comunArea.id, commercePeriod);
    }
  }, [comunArea, commercePeriod, loadCommerceSummary]);

  useEffect(() => {
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowProductModal(false);
        setAdjustTarget(null);
        setShowSaleModal(false);
        setShowReceiptModal(false);
      }
    }
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "PURGE_CACHES" });
    }
    window.location.href = "/login";
  }

  async function handleSaveBranding(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/branding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(brand),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        brand?: BrandingDto;
        contrastRatio?: number;
      };
      if (!res.ok || !json.brand) {
        pushToast("danger", json.error ?? "Los colores no cumplen contraste WCAG AA (mín. 4.5:1).");
        return;
      }
      setBrand(json.brand);
      setLastContrast(json.contrastRatio ?? null);
      applyLiveBrandToDocument(json.brand);
      pushToast(
        "success",
        `Marca "${json.brand.nombrePanel}" aplicada (WCAG AA ${json.contrastRatio?.toFixed(2)}:1).`,
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveArea(area: AreaDto, payload: Record<string, unknown>) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/areas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ areaId: area.id, ...payload }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; area?: AreaDto };
      if (!res.ok || !json.area) {
        pushToast("danger", json.error ?? "No se pudo actualizar el área.");
        return;
      }
      setAreas((prev) => prev.map((a) => (a.id === json.area!.id ? json.area! : a)));
      pushToast("success", `Configuración de "${json.area.nombreVisible}" guardada.`);
      const consRes = await fetch("/api/consolidated");
      if (consRes.ok) setConsolidated((await consRes.json()) as ConsolidatedDto);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    if (!activeCatalogArea) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/catalog/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: activeCatalogArea.id,
          codigo: prodCodigo,
          nombre: prodNombre,
          unidadMedida: prodUnidad,
          stockInicial: Number(prodStock) || 0,
          precioVenta: Number(prodVenta) || 0,
          precioCompra: prodCompra.trim() === "" ? null : Number(prodCompra),
          stockMinimo: Number(prodMin) || 0,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo crear el producto.");
        return;
      }
      setShowProductModal(false);
      setProdCodigo("");
      setProdNombre("");
      pushToast("success", `Producto "${prodNombre}" agregado al catálogo.`);
      await loadCatalog(activeCatalogArea.id);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdjustStock(e: FormEvent) {
    e.preventDefault();
    if (!adjustTarget || !activeCatalogArea) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/catalog/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: activeCatalogArea.id,
          productId: adjustTarget.id,
          expectedStock: adjustTarget.stock,
          newStock: Number(adjustNewStock),
          motivo: adjustReason,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo ajustar el stock.");
        return;
      }
      setAdjustTarget(null);
      setAdjustReason("");
      pushToast("success", `Stock de "${adjustTarget.nombre}" actualizado con trazabilidad.`);
      await loadCatalog(activeCatalogArea.id);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSale(e: FormEvent) {
    e.preventDefault();
    if (!comunArea || !saleProductId) return;
    const qty = Number(saleQty);
    const unitPrice = Number(salePrice);
    const total = Number((qty * unitPrice).toFixed(2));
    const ef = saleMetodo === "EFECTIVO" ? total : saleMetodo === "MIXTO" ? Number(saleEfectivo) || 0 : 0;
    const dig =
      saleMetodo === "YAPE" || saleMetodo === "TRANSFERENCIA"
        ? total
        : saleMetodo === "MIXTO"
          ? Number(saleDigital) || 0
          : 0;
    const deu = saleMetodo === "CREDITO" ? total : saleMetodo === "MIXTO" ? Number(saleDeuda) || 0 : 0;

    setSubmitting(true);
    try {
      const res = await fetch("/api/commerce/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: comunArea.id,
          idempotencyKey: crypto.randomUUID(),
          fecha: todayIsoLocal(),
          detalle: saleDetalle || undefined,
          metodo: saleMetodo,
          efectivo: ef,
          digital: dig,
          deuda: deu,
          items: [{ productId: saleProductId, quantity: qty, unitPrice }],
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo registrar la venta.");
        return;
      }
      setShowSaleModal(false);
      setSaleDetalle("");
      pushToast("success", "Venta registrada con descuento atómico de stock.");
      await Promise.all([
        loadCatalog(comunArea.id),
        loadCommerceSummary(comunArea.id, commercePeriod),
        fetch("/api/consolidated").then(async (r) => {
          if (r.ok) setConsolidated((await r.json()) as ConsolidatedDto);
        }),
      ]);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterReceipt(e: FormEvent) {
    e.preventDefault();
    if (!comunArea || !recProductId) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/commerce/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: comunArea.id,
          fecha: todayIsoLocal(),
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
        pushToast("danger", json.error ?? "No se pudo registrar la entrada.");
        return;
      }
      setShowReceiptModal(false);
      pushToast(
        "success",
        recModalidad === "CREDITO"
          ? `Entrada a crédito registrada (interés aplicado: ${((json.interesBpsAplicado ?? 0) / 100).toFixed(2)} %).`
          : "Entrada al contado registrada y stock actualizado.",
      );
      await Promise.all([
        loadCatalog(comunArea.id),
        loadCommerceSummary(comunArea.id, commercePeriod),
      ]);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddDomain(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ host: newDomainHost }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; domain?: DomainDto };
      if (!res.ok || !json.domain) {
        pushToast("danger", json.error ?? "Dominio inválido.");
        return;
      }
      setDomains((prev) => [...prev, json.domain!]);
      setNewDomainHost("");
      pushToast("success", `Dominio ${json.domain.host} registrado. Configura el registro CNAME para verificarlo.`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyDomain(domainId: string) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/domains", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domainId }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        verified?: boolean;
        domain?: DomainDto;
      };
      if (!res.ok) {
        pushToast("danger", json.error ?? "Error al verificar DNS.");
        return;
      }
      if (json.verified && json.domain) {
        setDomains((prev) => prev.map((d) => (d.id === json.domain!.id ? json.domain! : d)));
        pushToast("success", `DNS verificado. Caddy emitirá HTTPS automático para ${json.domain.host}.`);
      } else {
        pushToast("danger", "El registro CNAME aún no apunta al destino esperado.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.codigo.toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  // Datos visuales del gráfico comparativo (Común vs Propio)
  const chartData = useMemo(() => {
    if (!consolidated) return null;
    const cIng = parseCents(consolidated.negocioComun.ingresosPen);
    const cGas = parseCents(consolidated.negocioComun.gastosPen);
    const cNet = Math.max(0, parseCents(consolidated.negocioComun.gananciaNetaPen));
    const pIng = parseCents(consolidated.negocioPropio.ingresosPen);
    const pGas = parseCents(consolidated.negocioPropio.gastosPen);
    const pNet = Math.max(0, parseCents(consolidated.negocioPropio.gananciaNetaPen));
    const maxVal = Math.max(1, cIng, cGas, pIng, pGas);
    const totalIng = Math.max(1, cIng + pIng);
    return {
      cIng,
      cGas,
      cNet,
      pIng,
      pGas,
      pNet,
      maxVal,
      comunSharePct: Math.round((cIng / totalIng) * 100),
      propioSharePct: Math.round((pIng / totalIng) * 100),
    };
  }, [consolidated]);

  const navItems: ReadonlyArray<{
    readonly id: SectionKey;
    readonly label: string;
    readonly shortLabel: string;
    readonly icon: typeof LayoutDashboard;
  }> = [
    { id: "CONSOLIDADO", label: "Consolidado", shortLabel: "Inicio", icon: LayoutDashboard },
    {
      id: "COMUN",
      label: comunArea?.nombreVisible ?? "Negocio Común",
      shortLabel: "Común",
      icon: Store,
    },
    { id: "CATALOGO", label: "Catálogo & Stock", shortLabel: "Stock", icon: Package },
    {
      id: "PROPIO",
      label: propioArea?.nombreVisible ?? "Negocio Propio",
      shortLabel: "Propio",
      icon: Briefcase,
    },
    { id: "BRANDING", label: "Estudio de Marca", shortLabel: "Marca", icon: Palette },
    { id: "DOMINIOS", label: "Dominios & PWA", shortLabel: "Dominio", icon: Globe },
  ];

  if (loading) {
    return (
      <div className="gs-app-shell">
        <aside className="gs-sidebar">
          <div className="gs-skeleton" style={{ height: 48, marginBottom: 24 }} />
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="gs-skeleton" style={{ height: 42, marginBottom: 8 }} />
          ))}
        </aside>
        <main id="main-content" style={{ padding: 28, display: "grid", gap: 20 }}>
          <div className="gs-skeleton" style={{ height: 64 }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="gs-skeleton" style={{ height: 120 }} />
            ))}
          </div>
          <div className="gs-skeleton" style={{ height: 280 }} />
        </main>
      </div>
    );
  }

  return (
    <div className="gs-app-shell">
      {/* Persistent Desktop Sidebar */}
      <aside className="gs-sidebar" aria-label="Navegación principal del socio">
        <div style={{ display: "flex", alignItems: "center", gap: 11, padding: "4px 6px 20px" }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
              color: "var(--brand-on-primary)",
              fontWeight: 800,
              fontSize: 15,
              display: "grid",
              placeItems: "center",
              boxShadow: "var(--shadow-brand)",
              flexShrink: 0,
            }}
          >
            {brand.nombrePanel.slice(0, 2).toUpperCase()}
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
              {brand.nombrePanel}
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

        <nav style={{ display: "grid", gap: 5, flex: 1, alignContent: "start" }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className="gs-nav-item"
                data-active={section === item.id}
                onClick={() => setSection(item.id)}
              >
                <Icon size={18} strokeWidth={1.85} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {item.label}
                </span>
              </button>
            );
          })}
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
          <button type="button" onClick={handleLogout} className="gs-btn gs-btn-secondary gs-btn-sm" style={{ width: "100%" }}>
            <LogOut size={15} /> Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div style={{ display: "flex", flexDirection: "column", minWidth: 0, paddingBottom: 80 }}>
        {/* Sticky Executive Topbar */}
        <header
          className="gs-glass"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 30,
            borderTop: "none",
            borderLeft: "none",
            borderRight: "none",
          }}
        >
          <div
            style={{
              maxWidth: 1180,
              margin: "0 auto",
              padding: "14px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <h1 style={{ margin: 0, fontSize: 20 }}>
                {navItems.find((n) => n.id === section)?.label}
              </h1>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {consolidated ? `Período ${consolidated.from} al ${consolidated.to}` : "Espacio privado aislado por RLS"}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {/* Selector PEN / USD */}
              <div
                role="group"
                aria-label="Moneda de visualización"
                style={{
                  display: "inline-flex",
                  padding: 3,
                  borderRadius: 10,
                  background: "var(--surface-bg)",
                  border: "1px solid var(--border-line)",
                }}
              >
                {(["PEN", "USD"] as const).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setDisplayCurrency(cur)}
                    style={{
                      padding: "5px 11px",
                      borderRadius: 7,
                      border: "none",
                      background: displayCurrency === cur ? "var(--brand-primary)" : "transparent",
                      color: displayCurrency === cur ? "var(--brand-on-primary)" : "var(--text-muted)",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all 150ms ease",
                    }}
                  >
                    {cur}
                  </button>
                ))}
              </div>

              <a
                href="/api/reports/export?format=xlsx-csv"
                className="gs-btn gs-btn-secondary gs-btn-sm"
              >
                <FileSpreadsheet size={15} /> Excel/CSV
              </a>
              <a
                href="/api/reports/export?format=pdf-html"
                target="_blank"
                rel="noreferrer"
                className="gs-btn gs-btn-primary gs-btn-sm"
              >
                <FileText size={15} /> PDF Marca
              </a>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="gs-btn gs-btn-secondary gs-btn-sm"
                aria-label="Refrescar datos"
              >
                <RefreshCw size={15} />
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          style={{
            maxWidth: 1180,
            width: "100%",
            margin: "0 auto",
            padding: "24px 24px 36px",
            display: "grid",
            gap: 24,
          }}
        >
          {error && (
            <div role="alert" className="gs-alert gs-alert-danger">
              <AlertCircle size={18} /> <span>{error}</span>
            </div>
          )}

          {/* ==================== VISTA 1: CONSOLIDADO INDIVIDUAL ==================== */}
          {section === "CONSOLIDADO" && consolidated && (
            <div style={{ display: "grid", gap: 22 }}>
              {/* KPI Grid */}
              <section
                aria-label="Indicadores consolidados individuales"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                  gap: 16,
                }}
              >
                {[
                  {
                    label: "Ingresos Consolidados",
                    value: fmtMoney(consolidated.consolidado.ingresosTotalesPen, displayCurrency, rateVenta),
                    sub: "Negocio Común + Negocio Propio",
                    icon: ArrowUpRight,
                    tint: "var(--status-success-bg)",
                    ink: "var(--status-success-ink)",
                  },
                  {
                    label: "Gastos Totales",
                    value: fmtMoney(consolidated.consolidado.gastosTotalesPen, displayCurrency, rateVenta),
                    sub: "Costos operativos y egresos",
                    icon: ArrowDownRight,
                    tint: "var(--status-danger-bg)",
                    ink: "var(--status-danger-ink)",
                  },
                  {
                    label: "Ganancia Consolidada",
                    value: fmtMoney(consolidated.consolidado.gananciaConsolidadaPen, displayCurrency, rateVenta),
                    sub: "Resultado neto privado del socio",
                    icon: TrendingUp,
                    tint: "var(--brand-soft)",
                    ink: "var(--brand-primary)",
                  },
                  {
                    label: "Inventario Negocio Propio",
                    value: fmtMoney(consolidated.negocioPropio.valorInventarioPen, displayCurrency, rateVenta),
                    sub: `TC BCRP: S/ ${rateVenta.toFixed(3)} (${rateDate || "vigente"})`,
                    icon: Layers,
                    tint: "var(--accent-soft)",
                    ink: "var(--brand-accent)",
                  },
                ].map((kpi, idx) => {
                  const Icon = kpi.icon;
                  return (
                    <article
                      key={kpi.label}
                      className={`gs-card gs-card-hover gs-animate-in gs-stagger-${idx + 1}`}
                      style={{ padding: 20, display: "grid", gap: 10 }}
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
                          <Icon size={18} strokeWidth={1.85} />
                        </div>
                      </div>
                      <strong className="gs-tabular" style={{ fontSize: 25, fontFamily: "var(--font-display)" }}>
                        {kpi.value}
                      </strong>
                      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{kpi.sub}</span>
                    </article>
                  );
                })}
              </section>

              {/* Gráfico Comparativo + Distribución por Área */}
              {chartData && (
                <section
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
                    gap: 18,
                  }}
                >
                  <article className="gs-card gs-animate-in gs-stagger-2" style={{ padding: 24, display: "grid", gap: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <div>
                        <h2 style={{ margin: 0, fontSize: 18 }}>Desempeño por Área</h2>
                        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                          Ingresos vs. Gastos en tus 2 áreas privadas
                        </span>
                      </div>
                      <span className="gs-badge gs-badge-brand">Solo visible para ti</span>
                    </div>

                    {[
                      {
                        name: consolidated.negocioComun.nombre,
                        ing: chartData.cIng,
                        gas: chartData.cGas,
                        ingLabel: fmtMoney(consolidated.negocioComun.ingresosPen, displayCurrency, rateVenta),
                        gasLabel: fmtMoney(consolidated.negocioComun.gastosPen, displayCurrency, rateVenta),
                        netLabel: fmtMoney(consolidated.negocioComun.gananciaNetaPen, displayCurrency, rateVenta),
                      },
                      {
                        name: consolidated.negocioPropio.nombre,
                        ing: chartData.pIng,
                        gas: chartData.pGas,
                        ingLabel: fmtMoney(consolidated.negocioPropio.ingresosPen, displayCurrency, rateVenta),
                        gasLabel: fmtMoney(consolidated.negocioPropio.gastosPen, displayCurrency, rateVenta),
                        netLabel: fmtMoney(consolidated.negocioPropio.gananciaNetaPen, displayCurrency, rateVenta),
                      },
                    ].map((row) => (
                      <div key={row.name} style={{ display: "grid", gap: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                          <strong style={{ fontSize: 14 }}>{row.name}</strong>
                          <span className="gs-badge gs-badge-success gs-tabular">Neto: {row.netLabel}</span>
                        </div>

                        <div style={{ display: "grid", gap: 6 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ width: 64, fontSize: 12, color: "var(--text-muted)" }}>Ingresos</span>
                            <div
                              style={{
                                flex: 1,
                                height: 10,
                                borderRadius: 99,
                                background: "var(--surface-bg)",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                className="gs-chart-bar"
                                style={{
                                  width: `${Math.max(4, Math.round((row.ing / chartData.maxVal) * 100))}%`,
                                  height: "100%",
                                  borderRadius: 99,
                                  background: "linear-gradient(90deg, var(--brand-primary), var(--brand-accent))",
                                }}
                              />
                            </div>
                            <span className="gs-tabular" style={{ width: 104, textAlign: "right", fontSize: 12, fontWeight: 600 }}>
                              {row.ingLabel}
                            </span>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ width: 64, fontSize: 12, color: "var(--text-muted)" }}>Gastos</span>
                            <div
                              style={{
                                flex: 1,
                                height: 10,
                                borderRadius: 99,
                                background: "var(--surface-bg)",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                className="gs-chart-bar"
                                style={{
                                  width: `${Math.max(4, Math.round((row.gas / chartData.maxVal) * 100))}%`,
                                  height: "100%",
                                  borderRadius: 99,
                                  background: "#f97316",
                                }}
                              />
                            </div>
                            <span className="gs-tabular" style={{ width: 104, textAlign: "right", fontSize: 12, fontWeight: 600 }}>
                              {row.gasLabel}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </article>

                  {/* Acciones Rápidas + Participación */}
                  <article className="gs-card gs-animate-in gs-stagger-3" style={{ padding: 24, display: "grid", gap: 18 }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 18 }}>Acciones Rápidas</h2>
                      <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                        Opera en tus 2 áreas o personaliza la identidad de tu panel
                      </span>
                    </div>

                    <div style={{ display: "grid", gap: 10 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSection("CATALOGO");
                          setShowProductModal(true);
                        }}
                        className="gs-btn gs-btn-primary"
                        style={{ justifyContent: "space-between" }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                          <PackagePlus size={17} /> Crear producto en tu catálogo
                        </span>
                        <Plus size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSection("COMUN");
                          if (products[0]) {
                            setSaleProductId(products[0].id);
                            setSalePrice((Number(products[0].precioVentaPen) / 100).toString());
                          }
                          setShowSaleModal(true);
                        }}
                        className="gs-btn gs-btn-secondary"
                        style={{ justifyContent: "space-between" }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                          <ShoppingCart size={17} /> Registrar venta (Negocio Común)
                        </span>
                        <ArrowUpRight size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setSection("BRANDING")}
                        className="gs-btn gs-btn-secondary"
                        style={{ justifyContent: "space-between" }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                          <Palette size={17} /> Personalizar colores y modo oscuro
                        </span>
                        <Sparkles size={16} />
                      </button>

                      <a
                        href="/api/reports/export?format=xlsx-csv"
                        className="gs-btn gs-btn-secondary"
                        style={{ justifyContent: "space-between" }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                          <Download size={17} /> Descargar consolidado Excel/CSV
                        </span>
                        <FileSpreadsheet size={16} />
                      </a>
                    </div>
                  </article>
                </section>
              )}
            </div>
          )}

          {/* ==================== VISTA 2: NEGOCIO COMÚN ==================== */}
          {section === "COMUN" && comunArea && (
            <div style={{ display: "grid", gap: 22 }}>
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
                  aria-label="Período Negocio Común"
                  style={{
                    display: "inline-flex",
                    padding: 3,
                    borderRadius: 11,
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
                      onClick={() => setCommercePeriod(p.id)}
                      style={{
                        padding: "7px 14px",
                        borderRadius: 8,
                        border: "none",
                        background: commercePeriod === p.id ? "var(--brand-primary)" : "transparent",
                        color: commercePeriod === p.id ? "var(--brand-on-primary)" : "var(--text-muted)",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogAreaTipo("COMUN");
                      if (products[0]) {
                        setRecProductId(products[0].id);
                      }
                      setShowReceiptModal(true);
                    }}
                    className="gs-btn gs-btn-secondary gs-btn-sm"
                  >
                    <PackagePlus size={15} /> Registrar Entrada / Lote
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogAreaTipo("COMUN");
                      if (products[0]) {
                        setSaleProductId(products[0].id);
                        setSalePrice((Number(products[0].precioVentaPen) / 100).toString());
                      }
                      setShowSaleModal(true);
                    }}
                    className="gs-btn gs-btn-primary gs-btn-sm"
                  >
                    <ShoppingCart size={15} /> Registrar Venta
                  </button>
                </div>
              </div>

              {commerceSummary && (
                <section
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(215px, 1fr))",
                    gap: 16,
                  }}
                >
                  {[
                    {
                      label: "Ventas Totales",
                      value: fmtMoney(commerceSummary.profits.totalVentasPen, displayCurrency, rateVenta),
                      sub: `${commerceSummary.from} → ${commerceSummary.to}`,
                    },
                    {
                      label: "Disponible en Caja",
                      value: fmtMoney(commerceSummary.cash.disponibleCajaPen, displayCurrency, rateVenta),
                      sub: `Efectivo cobrado: ${fmtMoney(commerceSummary.cash.efectivoCobradoPen, displayCurrency, rateVenta)}`,
                    },
                    {
                      label: "Margen Bruto",
                      value: fmtMoney(commerceSummary.profits.margenBrutoPen, displayCurrency, rateVenta),
                      sub: `Descontado: ${fmtMoney(commerceSummary.profits.totalDescontadoPen, displayCurrency, rateVenta)}`,
                    },
                    {
                      label: "Ganancia Neta",
                      value: fmtMoney(commerceSummary.profits.gananciaNetaPen, displayCurrency, rateVenta),
                      sub:
                        commerceSummary.profits.margenNetoPct !== null
                          ? `Margen neto: ${commerceSummary.profits.margenNetoPct.toFixed(1)} %`
                          : "Completa costos de compra en catálogo",
                    },
                  ].map((item, idx) => (
                    <article
                      key={item.label}
                      className={`gs-card gs-card-hover gs-animate-in gs-stagger-${idx + 1}`}
                      style={{ padding: 20, display: "grid", gap: 8 }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>
                        {item.label}
                      </span>
                      <strong className="gs-tabular" style={{ fontSize: 24, fontFamily: "var(--font-display)" }}>
                        {item.value}
                      </strong>
                      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{item.sub}</span>
                    </article>
                  ))}
                </section>
              )}

              {/* Configuración independiente del Negocio Común */}
              <section className="gs-card gs-animate-in" style={{ padding: 24, display: "grid", gap: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Settings2 size={20} style={{ color: "var(--brand-primary)" }} />
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>Parámetros Propios de tu Negocio Común</h2>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                      Tus cambios en nombre, proveedor por defecto o % interés a crédito aplican{" "}
                      <strong>solo a tu cuenta</strong> y no afectan a ningún otro socio.
                    </span>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSaveArea(comunArea, {
                      nombreVisible: comunName,
                      proveedorDefecto: comunSupplier,
                      interesCreditoPercent: Number(comunInterest),
                    });
                  }}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                    gap: 14,
                    alignItems: "end",
                  }}
                >
                  <div className="gs-field">
                    <label htmlFor="comun-name" className="gs-label">
                      <span>Nombre visible del área</span>
                    </label>
                    <input
                      id="comun-name"
                      required
                      value={comunName}
                      onChange={(e) => setComunName(e.target.value)}
                      className="gs-input"
                    />
                  </div>
                  <div className="gs-field">
                    <label htmlFor="comun-sup" className="gs-label">
                      <span>Proveedor por defecto</span>
                    </label>
                    <input
                      id="comun-sup"
                      value={comunSupplier}
                      onChange={(e) => setComunSupplier(e.target.value)}
                      className="gs-input"
                    />
                  </div>
                  <div className="gs-field">
                    <label htmlFor="comun-int" className="gs-label">
                      <span>Interés crédito (%)</span>
                    </label>
                    <input
                      id="comun-int"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={comunInterest}
                      onChange={(e) => setComunInterest(e.target.value)}
                      className="gs-input gs-tabular"
                    />
                  </div>
                  <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                    {submitting ? <Loader2 size={16} className="gs-spin" /> : <Check size={16} />}
                    Guardar parámetros
                  </button>
                </form>
              </section>
            </div>
          )}

          {/* ==================== VISTA 3: CATÁLOGO & STOCK ==================== */}
          {section === "CATALOGO" && (
            <div style={{ display: "grid", gap: 20 }}>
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
                  style={{
                    display: "inline-flex",
                    padding: 3,
                    borderRadius: 11,
                    background: "var(--surface-card)",
                    border: "1px solid var(--border-line)",
                  }}
                >
                  {(["COMUN", "PROPIO"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCatalogAreaTipo(t)}
                      style={{
                        padding: "7px 14px",
                        borderRadius: 8,
                        border: "none",
                        background: catalogAreaTipo === t ? "var(--brand-primary)" : "transparent",
                        color: catalogAreaTipo === t ? "var(--brand-on-primary)" : "var(--text-muted)",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {t === "COMUN"
                        ? (comunArea?.nombreVisible ?? "Negocio Común")
                        : (propioArea?.nombreVisible ?? "Negocio Propio")}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ position: "relative", minWidth: 210 }}>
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
                      placeholder="Buscar código o producto..."
                      className="gs-input"
                      style={{ paddingLeft: 36, minHeight: 38, fontSize: 14 }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowProductModal(true)}
                    className="gs-btn gs-btn-primary gs-btn-sm"
                  >
                    <Plus size={16} /> Nuevo producto
                  </button>
                </div>
              </div>

              {catalogMetrics && (
                <section
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                    gap: 14,
                  }}
                >
                  <article className="gs-card" style={{ padding: 18 }}>
                    <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                      CAPITAL (Stock × P. Venta)
                    </span>
                    <strong className="gs-tabular" style={{ display: "block", fontSize: 22, marginTop: 6 }}>
                      {fmtMoney(catalogMetrics.capitalTotalPen, displayCurrency, rateVenta)}
                    </strong>
                  </article>
                  <article className="gs-card" style={{ padding: 18 }}>
                    <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                      INVERSIÓN (Stock × P. Compra)
                    </span>
                    <strong className="gs-tabular" style={{ display: "block", fontSize: 22, marginTop: 6 }}>
                      {fmtMoney(catalogMetrics.inversionTotalPen, displayCurrency, rateVenta)}
                    </strong>
                  </article>
                  <article className="gs-card" style={{ padding: 18 }}>
                    <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 600 }}>
                      GANANCIA PROYECTADA
                    </span>
                    <strong
                      className="gs-tabular"
                      style={{ display: "block", fontSize: 22, marginTop: 6, color: "var(--brand-primary)" }}
                    >
                      {fmtMoney(catalogMetrics.gananciaProyectadaTotalPen, displayCurrency, rateVenta)}
                    </strong>
                  </article>
                </section>
              )}

              {stockAlerts.length > 0 && (
                <div className="gs-alert gs-alert-warning">
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                  <span>
                    Tienes <strong>{stockAlerts.length}</strong> producto(s) por debajo del stock
                    mínimo configurado en esta área.
                  </span>
                </div>
              )}

              {filteredProducts.length === 0 ? (
                <div
                  className="gs-card"
                  style={{
                    padding: "48px 20px",
                    textAlign: "center",
                    display: "grid",
                    gap: 12,
                    justifyItems: "center",
                  }}
                >
                  <Package size={34} style={{ color: "var(--text-muted)", opacity: 0.7 }} />
                  <div>
                    <strong style={{ display: "block", fontSize: 16 }}>
                      Tu catálogo en esta área comienza vacío
                    </strong>
                    <span style={{ fontSize: 14, color: "var(--text-muted)" }}>
                      Cada socio administra sus propios productos, códigos y precios de forma independiente.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowProductModal(true)}
                    className="gs-btn gs-btn-primary"
                  >
                    <Plus size={16} /> Crear primer producto
                  </button>
                </div>
              ) : (
                <div className="gs-table-wrap">
                  <table className="gs-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Producto</th>
                        <th>Stock</th>
                        <th>P. Venta</th>
                        <th>P. Compra</th>
                        <th style={{ textAlign: "right" }}>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((p) => {
                        const low = p.stock <= p.stockMinimo;
                        return (
                          <tr key={p.id}>
                            <td className="gs-mono" style={{ fontWeight: 600 }}>
                              {p.codigo}
                            </td>
                            <td>
                              <strong>{p.nombre}</strong>
                              <small style={{ display: "block", color: "var(--text-muted)" }}>
                                Unidad: {p.unidadMedida} · Mín: {p.stockMinimo}
                              </small>
                            </td>
                            <td>
                              <span
                                className={
                                  low ? "gs-badge gs-badge-warning gs-tabular" : "gs-badge gs-badge-success gs-tabular"
                                }
                              >
                                {p.stock} {p.unidadMedida}
                              </span>
                            </td>
                            <td className="gs-tabular" style={{ fontWeight: 600 }}>
                              {fmtMoney(p.precioVentaPen, displayCurrency, rateVenta)}
                            </td>
                            <td className="gs-tabular" style={{ color: "var(--text-muted)" }}>
                              {p.precioCompraPen === null
                                ? "Sin definir"
                                : fmtMoney(p.precioCompraPen, displayCurrency, rateVenta)}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustTarget(p);
                                  setAdjustNewStock(String(p.stock));
                                  setAdjustReason("");
                                }}
                                className="gs-btn gs-btn-secondary gs-btn-sm"
                              >
                                <SlidersHorizontal size={14} /> Ajustar stock
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ==================== VISTA 4: NEGOCIO PROPIO ==================== */}
          {section === "PROPIO" && propioArea && consolidated && (
            <div style={{ display: "grid", gap: 22 }}>
              <section
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 16,
                }}
              >
                <article className="gs-card" style={{ padding: 20 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Ingresos</span>
                  <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                    {fmtMoney(consolidated.negocioPropio.ingresosPen, displayCurrency, rateVenta)}
                  </strong>
                </article>
                <article className="gs-card" style={{ padding: 20 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Gastos</span>
                  <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                    {fmtMoney(consolidated.negocioPropio.gastosPen, displayCurrency, rateVenta)}
                  </strong>
                </article>
                <article className="gs-card" style={{ padding: 20 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Ganancia Neta</span>
                  <strong
                    className="gs-tabular"
                    style={{ display: "block", fontSize: 25, marginTop: 8, color: "var(--brand-primary)" }}
                  >
                    {fmtMoney(consolidated.negocioPropio.gananciaNetaPen, displayCurrency, rateVenta)}
                  </strong>
                </article>
                <article className="gs-card" style={{ padding: 20 }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
                    Inventario Kárdex (CPP)
                  </span>
                  <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                    {fmtMoney(consolidated.negocioPropio.valorInventarioPen, displayCurrency, rateVenta)}
                  </strong>
                </article>
              </section>

              <section className="gs-card gs-animate-in" style={{ padding: 24, display: "grid", gap: 16 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Identidad y Rubro de tu Negocio Propio</h2>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                    Este espacio es 100 % libre: puede pertenecer a cualquier rubro (servicios,
                    restaurante, ferretería, consultoría, etc.).
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSaveArea(propioArea, {
                      nombreVisible: propioName,
                      rubro: propioRubro,
                    });
                  }}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 14,
                    alignItems: "end",
                  }}
                >
                  <div className="gs-field">
                    <label htmlFor="propio-name" className="gs-label">
                      <span>Nombre comercial de tu negocio</span>
                    </label>
                    <input
                      id="propio-name"
                      required
                      value={propioName}
                      onChange={(e) => setPropioName(e.target.value)}
                      className="gs-input"
                    />
                  </div>
                  <div className="gs-field">
                    <label htmlFor="propio-rubro" className="gs-label">
                      <span>Rubro / Giro</span>
                    </label>
                    <input
                      id="propio-rubro"
                      value={propioRubro}
                      onChange={(e) => setPropioRubro(e.target.value)}
                      placeholder="Ej. Restaurante, Servicios, Retail..."
                      className="gs-input"
                    />
                  </div>
                  <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                    {submitting ? <Loader2 size={16} className="gs-spin" /> : <Check size={16} />}
                    Guardar negocio propio
                  </button>
                </form>
              </section>
            </div>
          )}

          {/* ==================== VISTA 5: ESTUDIO DE MARCA BLANCA EN VIVO ==================== */}
          {section === "BRANDING" && (
            <div style={{ display: "grid", gap: 22 }}>
              <section className="gs-card gs-animate-in" style={{ padding: 24, display: "grid", gap: 20 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 20 }}>Estudio de Marca Blanca en Tiempo Real</h2>
                    <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                      Cada paleta se valida automáticamente contra contraste accesible{" "}
                      <strong>WCAG AA (≥ 4.5:1)</strong> y transforma tu panel al instante.
                    </p>
                  </div>
                  {lastContrast !== null && (
                    <span className="gs-badge gs-badge-success">
                      <CheckCircle2 size={14} /> Contraste WCAG AA {lastContrast.toFixed(2)}:1
                    </span>
                  )}
                </div>

                {/* 6 Presets Curados */}
                {presets.length > 0 && (
                  <div style={{ display: "grid", gap: 10 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-muted)" }}>
                      Plantillas ejecutivas certificadas WCAG AA (haz clic para previsualizar):
                    </span>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                        gap: 10,
                      }}
                    >
                      {presets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            const next: BrandingDto = {
                              ...brand,
                              colorPrimario: preset.colorPrimario,
                              colorSecundario: preset.colorSecundario,
                              colorAcento: preset.colorAcento,
                              modo: preset.modo,
                            };
                            setBrand(next);
                            applyLiveBrandToDocument(next);
                          }}
                          className="gs-card gs-card-hover"
                          style={{
                            padding: 12,
                            textAlign: "left",
                            cursor: "pointer",
                            display: "grid",
                            gap: 10,
                            borderColor:
                              brand.colorPrimario.toLowerCase() === preset.colorPrimario.toLowerCase() &&
                              brand.modo === preset.modo
                                ? "var(--brand-primary)"
                                : "var(--border-line)",
                          }}
                        >
                          <div style={{ display: "flex", gap: 6 }}>
                            {[preset.colorPrimario, preset.colorSecundario, preset.colorAcento].map((hex, i) => (
                              <span
                                key={i}
                                style={{
                                  width: 22,
                                  height: 22,
                                  borderRadius: 6,
                                  background: hex,
                                  border: "1px solid rgba(15,23,42,0.12)",
                                }}
                              />
                            ))}
                          </div>
                          <div>
                            <strong style={{ fontSize: 13, display: "block" }}>{preset.nombre}</strong>
                            <small style={{ color: "var(--text-muted)" }}>
                              Modo {preset.modo === "dark" ? "oscuro" : "claro"}
                            </small>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSaveBranding} style={{ display: "grid", gap: 18 }}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: 14,
                    }}
                  >
                    <div className="gs-field">
                      <label htmlFor="brand-name" className="gs-label">
                        <span>Nombre visible de tu panel *</span>
                      </label>
                      <input
                        id="brand-name"
                        required
                        minLength={2}
                        maxLength={80}
                        value={brand.nombrePanel}
                        onChange={(e) => setBrand({ ...brand, nombrePanel: e.target.value })}
                        className="gs-input"
                      />
                    </div>

                    <div className="gs-field">
                      <label htmlFor="brand-font" className="gs-label">
                        <span>Tipografía</span>
                      </label>
                      <select
                        id="brand-font"
                        value={brand.tipografia}
                        onChange={(e) => setBrand({ ...brand, tipografia: e.target.value })}
                        className="gs-select"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="gs-field">
                      <span className="gs-label">Modo visual</span>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        {(
                          [
                            { id: "light", label: "Claro", icon: Sun },
                            { id: "dark", label: "Oscuro", icon: Moon },
                          ] as const
                        ).map((m) => {
                          const Icon = m.icon;
                          const active = brand.modo === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                const next = { ...brand, modo: m.id };
                                setBrand(next);
                                applyLiveBrandToDocument(next);
                              }}
                              className={active ? "gs-btn gs-btn-primary gs-btn-sm" : "gs-btn gs-btn-secondary gs-btn-sm"}
                            >
                              <Icon size={15} /> {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: 14,
                    }}
                  >
                    {(
                      [
                        { key: "colorPrimario", label: "Color primario" },
                        { key: "colorSecundario", label: "Color secundario" },
                        { key: "colorAcento", label: "Color acento" },
                      ] as const
                    ).map((c) => (
                      <div key={c.key} className="gs-field">
                        <label htmlFor={`color-${c.key}`} className="gs-label">
                          <span>{c.label}</span>
                          <code style={{ fontSize: 12 }}>{brand[c.key]}</code>
                        </label>
                        <div style={{ display: "flex", gap: 8 }}>
                          <input
                            id={`color-${c.key}`}
                            type="color"
                            value={brand[c.key]}
                            onChange={(e) => {
                              const next = { ...brand, [c.key]: e.target.value };
                              setBrand(next);
                              applyLiveBrandToDocument(next);
                            }}
                            style={{
                              width: 52,
                              height: 44,
                              padding: 4,
                              borderRadius: 10,
                              border: "1px solid var(--border-line)",
                              background: "var(--surface-card)",
                              cursor: "pointer",
                            }}
                          />
                          <input
                            type="text"
                            value={brand[c.key]}
                            onChange={(e) => {
                              const next = { ...brand, [c.key]: e.target.value };
                              setBrand(next);
                              if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
                                applyLiveBrandToDocument(next);
                              }
                            }}
                            className="gs-input gs-mono"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                      {submitting ? (
                        <>
                          <Loader2 size={16} className="gs-spin" /> Validando WCAG AA...
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} /> Guardar y publicar mi marca
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* ==================== VISTA 6: DOMINIOS PROPIOS & PWA ==================== */}
          {section === "DOMINIOS" && (
            <div style={{ display: "grid", gap: 22 }}>
              <section className="gs-card gs-animate-in" style={{ padding: 24, display: "grid", gap: 18 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20 }}>Dominios Conectados y HTTPS Automático</h2>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                    Tu subdominio gratuito ya está activo. También puedes conectar tu propio dominio
                    empresarial apuntando un registro <code>CNAME</code> hacia:
                  </p>
                </div>

                <div
                  style={{
                    padding: "12px 16px",
                    borderRadius: 12,
                    background: "var(--surface-bg)",
                    border: "1px solid var(--border-line)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div>
                    <small style={{ color: "var(--text-muted)", display: "block" }}>Destino CNAME oficial</small>
                    <code style={{ fontSize: 14, fontWeight: 700 }}>{cnameTarget}</code>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(cnameTarget);
                      setCopiedCname(true);
                      window.setTimeout(() => setCopiedCname(false), 1800);
                    }}
                    className="gs-btn gs-btn-secondary gs-btn-sm"
                  >
                    {copiedCname ? <Check size={14} /> : <Copy size={14} />}
                    {copiedCname ? "Copiado" : "Copiar CNAME"}
                  </button>
                </div>

                <form onSubmit={handleAddDomain} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <input
                    required
                    value={newDomainHost}
                    onChange={(e) => setNewDomainHost(e.target.value)}
                    placeholder="panel.tuempresa.com"
                    aria-label="Nuevo dominio propio"
                    className="gs-input gs-mono"
                    style={{ flex: "1 1 260px" }}
                  />
                  <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                    <Plus size={16} /> Agregar dominio propio
                  </button>
                </form>

                <div className="gs-table-wrap">
                  <table className="gs-table">
                    <thead>
                      <tr>
                        <th>Host</th>
                        <th>Tipo</th>
                        <th>Estado TLS / DNS</th>
                        <th style={{ textAlign: "right" }}>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {domains.map((d) => (
                        <tr key={d.id}>
                          <td className="gs-mono" style={{ fontWeight: 600 }}>
                            {d.host}
                          </td>
                          <td>
                            <span className="gs-badge gs-badge-neutral">{d.tipo}</span>
                          </td>
                          <td>
                            <span
                              className={
                                d.verificado ? "gs-badge gs-badge-success" : "gs-badge gs-badge-warning"
                              }
                            >
                              {d.verificado ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                              {d.verificado ? "Verificado (HTTPS activo)" : "Pendiente CNAME"}
                            </span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {!d.verificado && (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleVerifyDomain(d.id)}
                                className="gs-btn gs-btn-secondary gs-btn-sm"
                              >
                                Verificar DNS
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="gs-card" style={{ padding: 22, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    background: "var(--brand-soft)",
                    color: "var(--brand-primary)",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <Smartphone size={22} />
                </div>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <strong style={{ display: "block", fontSize: 16 }}>
                    PWA Instalable con Identidad Propia
                  </strong>
                  <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                    Tu manifest dinámico (<code>/manifest.webmanifest</code>) hereda automáticamente
                    el nombre y colores de <strong>{brand.nombrePanel}</strong>. En Chrome, Edge o
                    Safari iOS usa “Agregar a pantalla de inicio”.
                  </span>
                </div>
                <a href="/manifest.webmanifest" target="_blank" rel="noreferrer" className="gs-btn gs-btn-secondary gs-btn-sm">
                  Ver manifest
                </a>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (≤ 5 ítems principales) */}
      <nav
        className="gs-mobile-only gs-glass"
        aria-label="Navegación móvil"
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 60,
          justifyContent: "space-around",
          padding: "8px 6px calc(8px + env(safe-area-inset-bottom))",
          borderLeft: "none",
          borderRight: "none",
          borderBottom: "none",
        }}
      >
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              style={{
                display: "grid",
                justifyItems: "center",
                gap: 3,
                minWidth: 56,
                minHeight: 44,
                padding: "4px 6px",
                border: "none",
                borderRadius: 10,
                background: active ? "var(--brand-soft)" : "transparent",
                color: active ? "var(--brand-primary)" : "var(--text-muted)",
                fontSize: 11,
                fontWeight: active ? 700 : 500,
                cursor: "pointer",
              }}
            >
              <Icon size={18} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* ==================== MODALES OPERATIVOS ==================== */}
      {showProductModal && (
        <div
          className="gs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowProductModal(false);
          }}
        >
          <div className="gs-modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>
                Nuevo producto ({activeCatalogArea?.nombreVisible})
              </h2>
              <button type="button" onClick={() => setShowProductModal(false)} className="gs-btn gs-btn-ghost gs-btn-sm">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} style={{ display: "grid", gap: 14 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12 }}>
                <div className="gs-field">
                  <label className="gs-label">Código *</label>
                  <input required value={prodCodigo} onChange={(e) => setProdCodigo(e.target.value)} placeholder="P001" className="gs-input gs-mono" />
                </div>
                <div className="gs-field">
                  <label className="gs-label">Nombre del producto *</label>
                  <input required value={prodNombre} onChange={(e) => setProdNombre(e.target.value)} placeholder="Ej. Producto Estándar" className="gs-input" />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                <div className="gs-field">
                  <label className="gs-label">Unidad</label>
                  <input value={prodUnidad} onChange={(e) => setProdUnidad(e.target.value)} className="gs-input" />
                </div>
                <div className="gs-field">
                  <label className="gs-label">Stock inicial</label>
                  <input type="number" min="0" value={prodStock} onChange={(e) => setProdStock(e.target.value)} className="gs-input gs-tabular" />
                </div>
                <div className="gs-field">
                  <label className="gs-label">Stock mínimo</label>
                  <input type="number" min="0" value={prodMin} onChange={(e) => setProdMin(e.target.value)} className="gs-input gs-tabular" />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="gs-field">
                  <label className="gs-label">Precio venta (S/) *</label>
                  <input type="number" step="0.01" min="0" required value={prodVenta} onChange={(e) => setProdVenta(e.target.value)} className="gs-input gs-tabular" />
                </div>
                <div className="gs-field">
                  <label className="gs-label">Precio compra (S/)</label>
                  <input type="number" step="0.01" min="0" value={prodCompra} onChange={(e) => setProdCompra(e.target.value)} className="gs-input gs-tabular" />
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
                <button type="button" onClick={() => setShowProductModal(false)} className="gs-btn gs-btn-secondary">
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                  {submitting ? <Loader2 size={15} className="gs-spin" /> : <Plus size={15} />}
                  Guardar producto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {adjustTarget && (
        <div
          className="gs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdjustTarget(null);
          }}
        >
          <div className="gs-modal">
            <h2 style={{ margin: "0 0 6px", fontSize: 20 }}>Ajuste de stock — {adjustTarget.nombre}</h2>
            <p style={{ margin: "0 0 16px", fontSize: 13, color: "var(--text-muted)" }}>
              Stock actual esperado: <strong>{adjustTarget.stock}</strong> (control optimista anti-colisión).
            </p>
            <form onSubmit={handleAdjustStock} style={{ display: "grid", gap: 14 }}>
              <div className="gs-field">
                <label className="gs-label">Nuevo stock *</label>
                <input type="number" min="0" required value={adjustNewStock} onChange={(e) => setAdjustNewStock(e.target.value)} className="gs-input gs-tabular" />
              </div>
              <div className="gs-field">
                <label className="gs-label">Motivo de auditoría *</label>
                <input required minLength={3} value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Ej. Inventario físico semanal" className="gs-input" />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" onClick={() => setAdjustTarget(null)} className="gs-btn gs-btn-secondary">
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                  Aplicar ajuste
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSaleModal && (
        <div
          className="gs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSaleModal(false);
          }}
        >
          <div className="gs-modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Registrar Venta (Negocio Común)</h2>
              <button type="button" onClick={() => setShowSaleModal(false)} className="gs-btn gs-btn-ghost gs-btn-sm">
                <X size={18} />
              </button>
            </div>
            {products.length === 0 ? (
              <div className="gs-alert gs-alert-warning">
                <AlertTriangle size={18} />
                <span>Primero crea al menos un producto en Catálogo & Stock para registrar ventas.</span>
              </div>
            ) : (
              <form onSubmit={handleRegisterSale} style={{ display: "grid", gap: 14 }}>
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
                    <input type="number" min="1" required value={saleQty} onChange={(e) => setSaleQty(e.target.value)} className="gs-input gs-tabular" />
                  </div>
                  <div className="gs-field">
                    <label className="gs-label">Precio unitario (S/) *</label>
                    <input type="number" step="0.01" min="0" required value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className="gs-input gs-tabular" />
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
                    <option value="TRANSFERENCIA">Transferencia</option>
                    <option value="MIXTO">Mixto (Efectivo + Digital + Deuda)</option>
                    <option value="CREDITO">Crédito (Deuda cliente)</option>
                  </select>
                </div>
                {saleMetodo === "MIXTO" && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                    <div className="gs-field">
                      <label className="gs-label">Efectivo</label>
                      <input type="number" step="0.01" min="0" value={saleEfectivo} onChange={(e) => setSaleEfectivo(e.target.value)} className="gs-input gs-tabular" />
                    </div>
                    <div className="gs-field">
                      <label className="gs-label">Digital</label>
                      <input type="number" step="0.01" min="0" value={saleDigital} onChange={(e) => setSaleDigital(e.target.value)} className="gs-input gs-tabular" />
                    </div>
                    <div className="gs-field">
                      <label className="gs-label">Deuda</label>
                      <input type="number" step="0.01" min="0" value={saleDeuda} onChange={(e) => setSaleDeuda(e.target.value)} className="gs-input gs-tabular" />
                    </div>
                  </div>
                )}
                <div className="gs-field">
                  <label className="gs-label">Detalle (opcional)</label>
                  <input value={saleDetalle} onChange={(e) => setSaleDetalle(e.target.value)} placeholder="Cliente o nota rápida" className="gs-input" />
                </div>
                <div
                  style={{
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: "var(--brand-soft)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Total de la venta</span>
                  <strong className="gs-tabular" style={{ fontSize: 20, color: "var(--brand-primary)" }}>
                    S/ {((Number(saleQty) || 0) * (Number(salePrice) || 0)).toFixed(2)}
                  </strong>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button type="button" onClick={() => setShowSaleModal(false)} className="gs-btn gs-btn-secondary">
                    Cancelar
                  </button>
                  <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                    {submitting ? <Loader2 size={15} className="gs-spin" /> : <ShoppingCart size={15} />}
                    Confirmar venta
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {showReceiptModal && comunArea && (
        <div
          className="gs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowReceiptModal(false);
          }}
        >
          <div className="gs-modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Registrar Entrada / Lote</h2>
              <button type="button" onClick={() => setShowReceiptModal(false)} className="gs-btn gs-btn-ghost gs-btn-sm">
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: "0 0 14px", fontSize: 13, color: "var(--text-muted)" }}>
              Proveedor por defecto: <strong>{comunArea.proveedorDefecto}</strong> · Interés crédito:{" "}
              <strong>{(comunArea.interesCreditoBps / 100).toFixed(2)} %</strong>
            </p>
            <form onSubmit={handleRegisterReceipt} style={{ display: "grid", gap: 14 }}>
              <div className="gs-field">
                <label className="gs-label">Producto *</label>
                <select required value={recProductId} onChange={(e) => setRecProductId(e.target.value)} className="gs-select">
                  <option value="">Selecciona un producto...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codigo} — {p.nombre} (Compra: {p.precioCompraPen ? `S/ ${(Number(p.precioCompraPen) / 100).toFixed(2)}` : "Sin costo"})
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="gs-field">
                  <label className="gs-label">Cantidad a ingresar *</label>
                  <input type="number" min="1" required value={recQty} onChange={(e) => setRecQty(e.target.value)} className="gs-input gs-tabular" />
                </div>
                <div className="gs-field">
                  <label className="gs-label">Modalidad</label>
                  <select value={recModalidad} onChange={(e) => setRecModalidad(e.target.value as "CONTADO" | "CREDITO")} className="gs-select">
                    <option value="CREDITO">Crédito ({(comunArea.interesCreditoBps / 100).toFixed(2)} %)</option>
                    <option value="CONTADO">Contado (0 %)</option>
                  </select>
                </div>
              </div>
              {recModalidad === "CREDITO" && (
                <div className="gs-field">
                  <label className="gs-label">Abono inicial opcional (S/)</label>
                  <input type="number" step="0.01" min="0" value={recPagoInicial} onChange={(e) => setRecPagoInicial(e.target.value)} className="gs-input gs-tabular" />
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" onClick={() => setShowReceiptModal(false)} className="gs-btn gs-btn-secondary">
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                  Registrar lote
                </button>
              </div>
            </form>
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
