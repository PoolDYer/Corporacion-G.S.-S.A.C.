"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  Check,
  CheckCircle2,
  Coins,
  Command,
  Copy,
  Crop,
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
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AnimatedMetric,
  CommandPalette,
  InteractiveAreaPerformanceChart,
  InteractiveDonutRing,
  SPRING_SNAPPY,
  SPRING_SMOOTH,
  SlideOverDrawer,
  SpotlightCard,
  type CommandAction,
} from "../../components/MotionPrimitives";
import { WcagContrastPolicy } from "../../../modules/branding-domains/public-api";
import { CircularLogoCropperModal } from "./CircularLogoCropperModal";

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
  readonly logoClaroUrl?: string | null;
  readonly logoOscuroUrl?: string | null;
  readonly iconoPwaUrl?: string | null;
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

function centsToMajor(centsStr: string | null | undefined): number {
  if (!centsStr) return 0;
  return Number(centsStr) / 100;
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

function applyLiveBrandToDocument(brand: BrandingDto) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const evalRes = WcagContrastPolicy.evaluateColorForMode(brand.colorPrimario, brand.modo);
  root.setAttribute("data-theme", brand.modo);
  root.style.setProperty("--brand-primary", brand.colorPrimario);
  root.style.setProperty("--brand-on-primary", evalRes?.onPrimary ?? "#ffffff");
  root.style.setProperty("--brand-secondary", brand.colorSecundario);
  root.style.setProperty("--brand-accent", brand.colorAcento);
  root.style.setProperty("--surface-bg", brand.modo === "dark" ? "#050811" : "#f6f8fc");
  root.style.setProperty("--surface-card", brand.modo === "dark" ? "#0c1222" : "#ffffff");
  root.style.setProperty("--text-ink", brand.modo === "dark" ? "#f8fafc" : "#0a0f1e");
  root.style.setProperty("--text-muted", brand.modo === "dark" ? "#94a3b8" : "#52607a");
  root.style.setProperty(
    "--border-line",
    brand.modo === "dark" ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.085)",
  );
}

function todayIsoLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function SocioWorkspace() {
  const [section, setSection] = useState<SectionKey>("CONSOLIDADO");
  const [displayCurrency, setDisplayCurrency] = useState<"PEN" | "USD">("PEN");
  const [hostLabel, setHostLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unrecognizedHost, setUnrecognizedHost] = useState(false);
  const [jumpSlug, setJumpSlug] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [cmdOpen, setCmdOpen] = useState(false);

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
    logoClaroUrl: null,
    logoOscuroUrl: null,
    iconoPwaUrl: null,
    colorPrimario: "#2563eb",
    colorSecundario: "#0b1120",
    colorAcento: "#06b6d4",
    tipografia: "Plus Jakarta Sans",
    modo: "light",
  });
  const [uploadingSlot, setUploadingSlot] = useState<"claro" | "oscuro" | null>(null);
  const [cropSession, setCropSession] = useState<{
    readonly slot: "claro" | "oscuro";
    readonly file: File;
  } | null>(null);
  const [presets, setPresets] = useState<PresetDto[]>([]);
  const [lastContrast, setLastContrast] = useState<number | null>(null);

  // Domains State
  const [domains, setDomains] = useState<DomainDto[]>([]);
  const [cnameTarget, setCnameTarget] = useState("");
  const [newDomainHost, setNewDomainHost] = useState("");
  const [copiedCname, setCopiedCname] = useState(false);

  // Area Editable Config
  const [comunName, setComunName] = useState("");
  const [comunSupplier, setComunSupplier] = useState("");
  const [comunInterest, setComunInterest] = useState("2");
  const [propioName, setPropioName] = useState("");
  const [propioRubro, setPropioRubro] = useState("");

  // Drawers
  const [showProductDrawer, setShowProductDrawer] = useState(false);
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

  const [showSaleDrawer, setShowSaleDrawer] = useState(false);
  const [saleProductId, setSaleProductId] = useState("");
  const [saleQty, setSaleQty] = useState("1");
  const [salePrice, setSalePrice] = useState("");
  const [saleMetodo, setSaleMetodo] = useState<"EFECTIVO" | "YAPE" | "TRANSFERENCIA" | "MIXTO" | "CREDITO">("EFECTIVO");
  const [saleEfectivo, setSaleEfectivo] = useState("");
  const [saleDigital, setSaleDigital] = useState("0");
  const [saleDeuda, setSaleDeuda] = useState("0");
  const [saleDetalle, setSaleDetalle] = useState("");

  const [showReceiptDrawer, setShowReceiptDrawer] = useState(false);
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
        if (consRes.status === 404) {
          setUnrecognizedHost(true);
          return;
        }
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
          await Promise.all([loadCatalog(cArea.id), loadCommerceSummary(cArea.id, "month")]);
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
    if (activeCatalogArea) void loadCatalog(activeCatalogArea.id);
  }, [activeCatalogArea, loadCatalog]);

  useEffect(() => {
    if (comunArea) void loadCommerceSummary(comunArea.id, commercePeriod);
  }, [comunArea, commercePeriod, loadCommerceSummary]);

  // Atajo global Ctrl+K / Cmd+K
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "PURGE_CACHES" });
    }
    window.location.href = "/login";
  }

  async function handleLogoUpload(slot: "claro" | "oscuro", file: File | null) {
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("slot", slot);
      const res = await fetch("/api/branding/logo", {
        method: "POST",
        body: form,
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        brand?: BrandingDto;
        format?: string;
      };
      if (!res.ok || !json.brand) {
        pushToast("danger", json.error ?? "No se pudo subir el logotipo.");
        return;
      }
      setBrand(json.brand);
      setCropSession(null);
      pushToast(
        "success",
        "Logotipo circular guardado y aplicado en todo tu panel.",
      );
    } finally {
      setUploadingSlot(null);
    }
  }

  async function handleRecropExistingLogo(slot: "claro" | "oscuro", url: string) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("No se pudo cargar el logotipo actual.");
      const blob = await res.blob();
      const file = new File([blob], "logo-actual.png", { type: blob.type || "image/png" });
      setCropSession({ slot, file });
    } catch {
      pushToast("danger", "No se pudo abrir el logotipo actual para re-encuadrar.");
    }
  }

  async function handleRemoveLogo(slot: "claro" | "oscuro") {
    setUploadingSlot(slot);
    try {
      const res = await fetch(`/api/branding/logo?slot=${slot}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string; brand?: BrandingDto };
      if (!res.ok || !json.brand) {
        pushToast("danger", json.error ?? "No se pudo quitar el logotipo.");
        return;
      }
      setBrand(json.brand);
      pushToast("success", "Logotipo removido; se restauraron las iniciales.");
    } finally {
      setUploadingSlot(null);
    }
  }

  const activeLogoUrl =
    brand.modo === "dark"
      ? (brand.logoOscuroUrl ?? brand.logoClaroUrl ?? null)
      : (brand.logoClaroUrl ?? brand.logoOscuroUrl ?? null);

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
        `Marca "${json.brand.nombrePanel}" publicada (WCAG AA ${json.contrastRatio?.toFixed(2)}:1).`,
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
      setShowProductDrawer(false);
      setProdCodigo("");
      setProdNombre("");
      pushToast("success", `Producto "${prodNombre}" creado en tu catálogo.`);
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
      pushToast("success", `Stock de "${adjustTarget.nombre}" ajustado con control optimista.`);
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
      setShowSaleDrawer(false);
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
      setShowReceiptDrawer(false);
      pushToast(
        "success",
        recModalidad === "CREDITO"
          ? `Entrada a crédito registrada (${((json.interesBpsAplicado ?? 0) / 100).toFixed(2)} %).`
          : "Entrada al contado registrada.",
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
      pushToast("success", `Dominio ${json.domain.host} registrado. Configura el CNAME para activar HTTPS.`);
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
        pushToast("danger", "El registro CNAME aún no apunta al destino oficial.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const openQuickSale = useCallback(() => {
    setCatalogAreaTipo("COMUN");
    if (products[0]) {
      setSaleProductId(products[0].id);
      setSalePrice((Number(products[0].precioVentaPen) / 100).toString());
    }
    setShowSaleDrawer(true);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.codigo.toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  const chartSeries = useMemo(() => {
    if (!consolidated) return [];
    return [
      {
        label: consolidated.negocioComun.nombre,
        ingresos: centsToMajor(consolidated.negocioComun.ingresosPen),
        gastos: centsToMajor(consolidated.negocioComun.gastosPen),
        neto: centsToMajor(consolidated.negocioComun.gananciaNetaPen),
      },
      {
        label: consolidated.negocioPropio.nombre,
        ingresos: centsToMajor(consolidated.negocioPropio.ingresosPen),
        gastos: centsToMajor(consolidated.negocioPropio.gastosPen),
        neto: centsToMajor(consolidated.negocioPropio.gananciaNetaPen),
      },
    ];
  }, [consolidated]);

  const donutStats = useMemo(() => {
    if (!consolidated) return { comunPct: 50, propioPct: 50 };
    const c = centsToMajor(consolidated.negocioComun.ingresosPen);
    const p = centsToMajor(consolidated.negocioPropio.ingresosPen);
    const sum = c + p;
    if (sum <= 0) return { comunPct: 50, propioPct: 50 };
    const cp = Math.round((c / sum) * 100);
    return { comunPct: cp, propioPct: 100 - cp };
  }, [consolidated]);

  const navItems: ReadonlyArray<{
    readonly id: SectionKey;
    readonly label: string;
    readonly shortLabel: string;
    readonly icon: typeof LayoutDashboard;
  }> = useMemo(
    () => [
      { id: "CONSOLIDADO", label: "Consolidado", shortLabel: "Inicio", icon: LayoutDashboard },
      { id: "COMUN", label: comunArea?.nombreVisible ?? "Negocio Común", shortLabel: "Común", icon: Store },
      { id: "CATALOGO", label: "Catálogo & Stock", shortLabel: "Stock", icon: Package },
      { id: "PROPIO", label: propioArea?.nombreVisible ?? "Negocio Propio", shortLabel: "Propio", icon: Briefcase },
      { id: "BRANDING", label: "Estudio de Marca", shortLabel: "Marca", icon: Palette },
      { id: "DOMINIOS", label: "Dominios & PWA", shortLabel: "Dominio", icon: Globe },
    ],
    [comunArea, propioArea],
  );

  // Evaluación en vivo WCAG AA + sugerencia inteligente preservando el matiz del socio
  const liveContrast = useMemo(
    () => WcagContrastPolicy.evaluateColorForMode(brand.colorPrimario, brand.modo),
    [brand.colorPrimario, brand.modo],
  );
  const smartAdaptation = useMemo(
    () => WcagContrastPolicy.adaptColorForMode(brand.colorPrimario, brand.modo),
    [brand.colorPrimario, brand.modo],
  );

  function switchBrandMode(targetMode: "light" | "dark") {
    const adapted = WcagContrastPolicy.adaptColorForMode(brand.colorPrimario, targetMode);
    const nextPrimary = adapted?.passesWcagAA ? adapted.adapted : brand.colorPrimario;
    const next: BrandingDto = {
      ...brand,
      modo: targetMode,
      colorPrimario: nextPrimary,
    };
    setBrand(next);
    applyLiveBrandToDocument(next);
    if (adapted?.changed) {
      pushToast(
        "success",
        `Adecuamos tu tono (${brand.colorPrimario} → ${nextPrimary}) al modo ${targetMode === "dark" ? "oscuro" : "claro"} conservando tu matiz (WCAG AA ${adapted.surfaceRatio.toFixed(1)}:1).`,
      );
    }
  }

  // Acciones de la Paleta de Comandos (Ctrl+K / ⌘K)
  const commandActions: readonly CommandAction[] = useMemo(
    () => [
      {
        id: "act-sale",
        label: "Registrar nueva venta",
        hint: "Abrir panel rápido de punto de venta (Negocio Común)",
        group: "Acción",
        icon: <ShoppingCart size={16} />,
        onSelect: openQuickSale,
      },
      {
        id: "act-product",
        label: "Crear nuevo producto",
        hint: "Agregar artículo al catálogo con stock inicial",
        group: "Acción",
        icon: <PackagePlus size={16} />,
        onSelect: () => {
          setSection("CATALOGO");
          setShowProductDrawer(true);
        },
      },
      {
        id: "act-currency",
        label: `Cambiar moneda a ${displayCurrency === "PEN" ? "USD (Dólares)" : "PEN (Soles)"}`,
        hint: `Tipo de cambio BCRP vigente: S/ ${rateVenta.toFixed(3)}`,
        group: "Vista",
        icon: <Coins size={16} />,
        onSelect: () => setDisplayCurrency((c) => (c === "PEN" ? "USD" : "PEN")),
      },
      {
        id: "act-theme",
        label: `Previsualizar modo ${brand.modo === "dark" ? "Claro" : "Oscuro"}`,
        hint: "Adecua tu color automáticamente conservando el mismo matiz",
        group: "Marca",
        icon: brand.modo === "dark" ? <Sun size={16} /> : <Moon size={16} />,
        onSelect: () => switchBrandMode(brand.modo === "dark" ? "light" : "dark"),
      },
      ...navItems.map((n) => ({
        id: `nav-${n.id}`,
        label: `Ir a ${n.label}`,
        group: "Navegación",
        icon: <n.icon size={16} />,
        onSelect: () => setSection(n.id),
      })),
      {
        id: "exp-csv",
        label: "Exportar Consolidado Excel / CSV",
        hint: "Descarga segura anti-Formula Injection",
        group: "Exportar",
        icon: <FileSpreadsheet size={16} />,
        onSelect: () => {
          window.location.href = "/api/reports/export?format=xlsx-csv";
        },
      },
      {
        id: "exp-pdf",
        label: "Exportar Reporte PDF con Marca",
        group: "Exportar",
        icon: <FileText size={16} />,
        onSelect: () => {
          window.open("/api/reports/export?format=pdf-html", "_blank", "noopener");
        },
      },
    ],
    [brand, displayCurrency, navItems, openQuickSale, rateVenta],
  );

  if (loading) {
    return (
      <div className="gs-app-shell">
        <aside className="gs-sidebar">
          <div className="gs-skeleton" style={{ height: 50, marginBottom: 24 }} />
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="gs-skeleton" style={{ height: 42, marginBottom: 8 }} />
          ))}
        </aside>
        <main id="main-content" style={{ padding: 28, display: "grid", gap: 20 }}>
          <div className="gs-skeleton" style={{ height: 64 }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="gs-skeleton" style={{ height: 126 }} />
            ))}
          </div>
          <div className="gs-skeleton" style={{ height: 300 }} />
        </main>
      </div>
    );
  }

  if (unrecognizedHost) {
    return (
      <main
        id="main-content"
        style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}
      >
        <SpotlightCard interactive={false} style={{ maxWidth: 480, width: "100%", padding: 32 }}>
          <div style={{ display: "grid", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: "var(--brand-soft)",
                  color: "var(--brand-primary)",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Globe size={23} />
              </div>
              <div>
                <h1 style={{ margin: 0, fontSize: 22 }}>Selecciona tu espacio de socio</h1>
                <span className="gs-mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Host actual: {hostLabel}
                </span>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
              Cada socio accede desde su propio subdominio o dominio personalizado. Escribe el slug
              de tu socio para abrir su panel privado, o crea uno nuevo desde la Consola de
              Administrador.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = jumpSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
                if (!clean) return;
                const port = window.location.port ? `:${window.location.port}` : "";
                window.location.href = `${window.location.protocol}//${clean}.localhost${port}/login`;
              }}
              style={{ display: "grid", gap: 12 }}
            >
              <div className="gs-field">
                <label htmlFor="jump-socio-slug" className="gs-label">
                  <span>Slug del socio</span>
                  <span className="gs-helper gs-mono">{jumpSlug || "norte"}.localhost:3000</span>
                </label>
                <input
                  id="jump-socio-slug"
                  required
                  value={jumpSlug}
                  onChange={(e) => setJumpSlug(e.target.value)}
                  placeholder="ej. norte"
                  className="gs-input gs-mono"
                />
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="submit" className="gs-btn gs-btn-primary" style={{ flex: 1 }}>
                  Ir al portal del socio
                </button>
                <a href="/admin" className="gs-btn gs-btn-secondary">
                  Ir a /admin
                </a>
              </div>
            </form>
          </div>
        </SpotlightCard>
      </main>
    );
  }

  return (
    <div className="gs-app-shell">
      {/* Persistent Linear-Style Glass Sidebar */}
      <aside className="gs-sidebar" aria-label="Navegación del socio">
        <div style={{ display: "flex", alignItems: "center", gap: 11, padding: "4px 6px 20px" }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: activeLogoUrl
                ? "var(--surface-bg)"
                : "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
              border: activeLogoUrl ? "2px solid color-mix(in srgb, var(--brand-primary) 38%, var(--border-line))" : "none",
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
                alt={`Logo ${brand.nombrePanel}`}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            ) : (
              brand.nombrePanel.slice(0, 2).toUpperCase()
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

        {/* Quick Command Search Bar */}
        <button
          type="button"
          onClick={() => setCmdOpen(true)}
          className="gs-cmd-trigger"
          style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Search size={14} /> Buscar o ejecutar...
          </span>
          <span className="gs-kbd">Ctrl K</span>
        </button>

        {/* Animated Shared-Element Navigation */}
        <nav style={{ display: "grid", gap: 4, flex: 1, alignContent: "start" }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="gs-nav-btn"
                data-active={active}
                onClick={() => setSection(item.id)}
              >
                {active && (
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
          <button
            type="button"
            onClick={handleLogout}
            className="gs-btn gs-btn-secondary gs-btn-sm"
            style={{ width: "100%" }}
          >
            <LogOut size={15} /> Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main Executive Stage */}
      <div style={{ display: "flex", flexDirection: "column", minWidth: 0, paddingBottom: 88 }}>
        {/* Frosted Apple/Linear Topbar */}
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
              maxWidth: 1200,
              margin: "0 auto",
              padding: "13px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <h1 style={{ margin: 0, fontSize: 21 }}>
                {navItems.find((n) => n.id === section)?.label}
              </h1>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {consolidated ? `Período ${consolidated.from} al ${consolidated.to} · Privacidad RLS` : "Espacio aislado"}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {/* PEN / USD Spring Toggle */}
              <div
                role="group"
                aria-label="Moneda de visualización"
                style={{
                  display: "inline-flex",
                  padding: 3,
                  borderRadius: 11,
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
                      position: "relative",
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "none",
                      background: "transparent",
                      color: displayCurrency === cur ? "var(--brand-on-primary)" : "var(--text-muted)",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {displayCurrency === cur && (
                      <motion.span
                        layoutId="currency-pill"
                        transition={SPRING_SNAPPY}
                        style={{
                          position: "absolute",
                          inset: 0,
                          borderRadius: 8,
                          background: "var(--brand-primary)",
                          zIndex: 0,
                        }}
                      />
                    )}
                    <span style={{ position: "relative", zIndex: 1 }}>{cur}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={openQuickSale}
                className="gs-btn gs-btn-primary gs-btn-sm"
              >
                <ShoppingCart size={15} /> Venta rápida
              </button>

              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="gs-btn gs-btn-secondary gs-btn-sm"
                aria-label="Abrir paleta de comandos"
              >
                <Command size={14} /> K
              </button>

              <button
                type="button"
                onClick={() => void loadAll()}
                className="gs-btn gs-btn-secondary gs-btn-sm gs-hide-sm"
                aria-label="Refrescar"
              >
                <RefreshCw size={15} />
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          style={{
            maxWidth: 1200,
            width: "100%",
            margin: "0 auto",
            padding: "24px 24px 36px",
          }}
        >
          {error && (
            <div role="alert" className="gs-alert gs-alert-danger" style={{ marginBottom: 20 }}>
              <AlertCircle size={18} /> <span>{error}</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {/* ==================== 1. CONSOLIDADO INDIVIDUAL ==================== */}
            {section === "CONSOLIDADO" && consolidated && (
              <motion.div
                key="view-consolidado"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
                style={{ display: "grid", gap: 22 }}
              >
                {/* 4 Animated Spotlight KPIs */}
                <section
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
                    gap: 16,
                  }}
                >
                  {[
                    {
                      label: "Ingresos Consolidados",
                      numeric: centsToMajor(consolidated.consolidado.ingresosTotalesPen),
                      pending: false,
                      sub: "Negocio Común + Negocio Propio",
                      icon: ArrowUpRight,
                      tint: "var(--status-success-bg)",
                      ink: "var(--status-success-ink)",
                    },
                    {
                      label: "Gastos Totales",
                      numeric: centsToMajor(consolidated.consolidado.gastosTotalesPen),
                      pending: false,
                      sub: "Costos operativos y compras",
                      icon: ArrowDownRight,
                      tint: "var(--status-danger-bg)",
                      ink: "var(--status-danger-ink)",
                    },
                    {
                      label: "Ganancia Consolidada",
                      numeric: centsToMajor(consolidated.consolidado.gananciaConsolidadaPen),
                      pending: consolidated.consolidado.gananciaConsolidadaPen === null,
                      sub: "Utilidad neta exclusiva del socio",
                      icon: TrendingUp,
                      tint: "var(--brand-soft)",
                      ink: "var(--brand-primary)",
                    },
                    {
                      label: "Inventario Negocio Propio",
                      numeric: centsToMajor(consolidated.negocioPropio.valorInventarioPen),
                      pending: false,
                      sub: `TC BCRP: S/ ${rateVenta.toFixed(3)} (${rateDate || "hoy"})`,
                      icon: Layers,
                      tint: "var(--accent-soft)",
                      ink: "var(--brand-accent)",
                    },
                  ].map((kpi, idx) => {
                    const Icon = kpi.icon;
                    return (
                      <SpotlightCard key={kpi.label} delay={idx * 0.05} style={{ padding: 20 }}>
                        <div style={{ display: "grid", gap: 10 }}>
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
                          {kpi.pending ? (
                            <strong style={{ fontSize: 20, fontFamily: "var(--font-display)" }}>
                              Pendiente costos
                            </strong>
                          ) : (
                            <AnimatedMetric
                              value={kpi.numeric}
                              formatter={(n) => fmtAmount(n, displayCurrency, rateVenta)}
                              style={{ fontSize: 26, fontWeight: 800, fontFamily: "var(--font-display)" }}
                            />
                          )}
                          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{kpi.sub}</span>
                        </div>
                      </SpotlightCard>
                    );
                  })}
                </section>

                {/* Interactive Charts Row */}
                <section
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
                    gap: 18,
                  }}
                >
                  <SpotlightCard interactive={false} delay={0.1} style={{ padding: 24 }}>
                    <div style={{ display: "grid", gap: 18 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <div>
                          <h2 style={{ margin: 0, fontSize: 18 }}>Comparativa de tus 2 Áreas</h2>
                          <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                            Pasa el cursor sobre cada área para ver el desglose exacto
                          </span>
                        </div>
                        <span className="gs-badge gs-badge-brand">Privado</span>
                      </div>

                      <InteractiveAreaPerformanceChart
                        series={chartSeries}
                        formatValue={(val) => fmtAmount(val, displayCurrency, rateVenta)}
                      />
                    </div>
                  </SpotlightCard>

                  <SpotlightCard interactive={false} delay={0.14} style={{ padding: 24 }}>
                    <div style={{ display: "grid", gap: 20, height: "100%", alignContent: "space-between" }}>
                      <div>
                        <h2 style={{ margin: 0, fontSize: 18 }}>Participación de Ingresos</h2>
                        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                          Distribución porcentual entre tus dos negocios
                        </span>
                      </div>

                      <InteractiveDonutRing
                        comunPct={donutStats.comunPct}
                        propioPct={donutStats.propioPct}
                        comunLabel={consolidated.negocioComun.nombre}
                        propioLabel={consolidated.negocioPropio.nombre}
                        centerValue={fmtCents(consolidated.consolidado.ingresosTotalesPen, displayCurrency, rateVenta)}
                        centerCaption="Total ingresos"
                      />

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <a href="/api/reports/export?format=xlsx-csv" className="gs-btn gs-btn-secondary gs-btn-sm">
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
                      </div>
                    </div>
                  </SpotlightCard>
                </section>
              </motion.div>
            )}

            {/* ==================== 2. NEGOCIO COMÚN ==================== */}
            {section === "COMUN" && comunArea && (
              <motion.div
                key="view-comun"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
                style={{ display: "grid", gap: 22 }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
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
                        onClick={() => setCommercePeriod(p.id)}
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

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setCatalogAreaTipo("COMUN");
                        if (products[0]) setRecProductId(products[0].id);
                        setShowReceiptDrawer(true);
                      }}
                      className="gs-btn gs-btn-secondary gs-btn-sm"
                    >
                      <PackagePlus size={15} /> Registrar Entrada / Lote
                    </button>
                    <button type="button" onClick={openQuickSale} className="gs-btn gs-btn-primary gs-btn-sm">
                      <ShoppingCart size={15} /> Registrar Venta
                    </button>
                  </div>
                </div>

                {commerceSummary && (
                  <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 16 }}>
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
                        sub: `Descontado: ${fmtCents(commerceSummary.profits.totalDescontadoPen, displayCurrency, rateVenta)}`,
                      },
                      {
                        label: "Ganancia Neta",
                        val: fmtCents(commerceSummary.profits.gananciaNetaPen, displayCurrency, rateVenta),
                        sub:
                          commerceSummary.profits.margenNetoPct !== null
                            ? `Margen neto: ${commerceSummary.profits.margenNetoPct.toFixed(1)} %`
                            : "Registra precios de compra en catálogo",
                      },
                    ].map((item, idx) => (
                      <SpotlightCard key={item.label} delay={idx * 0.05} style={{ padding: 20 }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>{item.label}</span>
                        <strong className="gs-tabular" style={{ display: "block", fontSize: 25, margin: "8px 0 4px", fontFamily: "var(--font-display)" }}>
                          {item.val}
                        </strong>
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{item.sub}</span>
                      </SpotlightCard>
                    ))}
                  </section>
                )}

                <SpotlightCard interactive={false} style={{ padding: 24 }}>
                  <div style={{ display: "grid", gap: 16 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <Settings2 size={20} style={{ color: "var(--brand-primary)" }} />
                      <div>
                        <h2 style={{ margin: 0, fontSize: 18 }}>Parámetros Independientes de tu Negocio Común</h2>
                        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                          Personaliza el nombre visible, proveedor por defecto o tasa de interés sin afectar a otros socios.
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
                      style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, alignItems: "end" }}
                    >
                      <div className="gs-field">
                        <label htmlFor="comun-name" className="gs-label">Nombre visible</label>
                        <input id="comun-name" required value={comunName} onChange={(e) => setComunName(e.target.value)} className="gs-input" />
                      </div>
                      <div className="gs-field">
                        <label htmlFor="comun-sup" className="gs-label">Proveedor por defecto</label>
                        <input id="comun-sup" value={comunSupplier} onChange={(e) => setComunSupplier(e.target.value)} className="gs-input" />
                      </div>
                      <div className="gs-field">
                        <label htmlFor="comun-int" className="gs-label">Interés crédito (%)</label>
                        <input id="comun-int" type="number" step="0.1" min="0" max="100" value={comunInterest} onChange={(e) => setComunInterest(e.target.value)} className="gs-input gs-tabular" />
                      </div>
                      <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                        {submitting ? <Loader2 size={16} className="gs-spin" /> : <Check size={16} />}
                        Guardar cambios
                      </button>
                    </form>
                  </div>
                </SpotlightCard>
              </motion.div>
            )}

            {/* ==================== 3. CATÁLOGO & STOCK ==================== */}
            {section === "CATALOGO" && (
              <motion.div
                key="view-catalogo"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
                style={{ display: "grid", gap: 20 }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                  <div style={{ display: "inline-flex", padding: 3, borderRadius: 12, background: "var(--surface-card)", border: "1px solid var(--border-line)" }}>
                    {(["COMUN", "PROPIO"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setCatalogAreaTipo(t)}
                        style={{
                          position: "relative",
                          padding: "7px 14px",
                          borderRadius: 9,
                          border: "none",
                          background: "transparent",
                          color: catalogAreaTipo === t ? "var(--brand-on-primary)" : "var(--text-muted)",
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {catalogAreaTipo === t && (
                          <motion.span
                            layoutId="catalog-area-pill"
                            transition={SPRING_SNAPPY}
                            style={{ position: "absolute", inset: 0, borderRadius: 9, background: "var(--brand-primary)", zIndex: 0 }}
                          />
                        )}
                        <span style={{ position: "relative", zIndex: 1 }}>
                          {t === "COMUN" ? (comunArea?.nombreVisible ?? "Negocio Común") : (propioArea?.nombreVisible ?? "Negocio Propio")}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ position: "relative", minWidth: 220 }}>
                      <Search size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Buscar código o producto..."
                        className="gs-input"
                        style={{ paddingLeft: 36, minHeight: 38, fontSize: 14 }}
                      />
                    </div>
                    <button type="button" onClick={() => setShowProductDrawer(true)} className="gs-btn gs-btn-primary gs-btn-sm">
                      <Plus size={16} /> Nuevo producto
                    </button>
                  </div>
                </div>

                {catalogMetrics && (
                  <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
                    <SpotlightCard style={{ padding: 18 }}>
                      <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>CAPITAL PROYECTADO</span>
                      <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6 }}>
                        {fmtCents(catalogMetrics.capitalTotalPen, displayCurrency, rateVenta)}
                      </strong>
                    </SpotlightCard>
                    <SpotlightCard delay={0.05} style={{ padding: 18 }}>
                      <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>INVERSIÓN EN STOCK</span>
                      <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6 }}>
                        {fmtCents(catalogMetrics.inversionTotalPen, displayCurrency, rateVenta)}
                      </strong>
                    </SpotlightCard>
                    <SpotlightCard delay={0.1} style={{ padding: 18 }}>
                      <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>GANANCIA PROYECTADA</span>
                      <strong className="gs-tabular" style={{ display: "block", fontSize: 23, marginTop: 6, color: "var(--brand-primary)" }}>
                        {fmtCents(catalogMetrics.gananciaProyectadaTotalPen, displayCurrency, rateVenta)}
                      </strong>
                    </SpotlightCard>
                  </section>
                )}

                {stockAlerts.length > 0 && (
                  <div className="gs-alert gs-alert-warning">
                    <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                    <span>Tienes <strong>{stockAlerts.length}</strong> producto(s) por debajo del stock mínimo.</span>
                  </div>
                )}

                {filteredProducts.length === 0 ? (
                  <SpotlightCard interactive={false} style={{ padding: "52px 20px", textAlign: "center" }}>
                    <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
                      <Package size={34} style={{ color: "var(--text-muted)", opacity: 0.7 }} />
                      <strong style={{ fontSize: 17 }}>Tu catálogo comienza vacío por diseño</strong>
                      <span style={{ fontSize: 14, color: "var(--text-muted)", maxWidth: 420 }}>
                        Cada socio crea y gestiona sus propios productos, códigos y precios de forma 100 % privada.
                      </span>
                      <button type="button" onClick={() => setShowProductDrawer(true)} className="gs-btn gs-btn-primary">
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
                          const ratio = Math.min(100, Math.round((p.stock / Math.max(1, p.stockMinimo * 3)) * 100));
                          return (
                            <tr key={p.id}>
                              <td className="gs-mono" style={{ fontWeight: 700 }}>{p.codigo}</td>
                              <td>
                                <strong>{p.nombre}</strong>
                                <small style={{ display: "block", color: "var(--text-muted)" }}>
                                  Unidad: {p.unidadMedida} · Mínimo: {p.stockMinimo}
                                </small>
                              </td>
                              <td style={{ minWidth: 160 }}>
                                <div style={{ display: "grid", gap: 5 }}>
                                  <span className={low ? "gs-badge gs-badge-warning gs-tabular" : "gs-badge gs-badge-success gs-tabular"} style={{ width: "fit-content" }}>
                                    {p.stock} {p.unidadMedida}
                                  </span>
                                  <div style={{ height: 5, borderRadius: 99, background: "var(--surface-bg)", overflow: "hidden" }}>
                                    <div style={{ width: `${ratio}%`, height: "100%", background: low ? "#f59e0b" : "#10b981", borderRadius: 99 }} />
                                  </div>
                                </div>
                              </td>
                              <td className="gs-tabular" style={{ fontWeight: 700 }}>
                                {fmtCents(p.precioVentaPen, displayCurrency, rateVenta)}
                              </td>
                              <td className="gs-tabular" style={{ color: "var(--text-muted)" }}>
                                {p.precioCompraPen === null ? "Sin costo" : fmtCents(p.precioCompraPen, displayCurrency, rateVenta)}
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
              </motion.div>
            )}

            {/* ==================== 4. NEGOCIO PROPIO ==================== */}
            {section === "PROPIO" && propioArea && consolidated && (
              <motion.div
                key="view-propio"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
                style={{ display: "grid", gap: 22 }}
              >
                <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))", gap: 16 }}>
                  <SpotlightCard style={{ padding: 20 }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Ingresos Propios</span>
                    <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                      {fmtCents(consolidated.negocioPropio.ingresosPen, displayCurrency, rateVenta)}
                    </strong>
                  </SpotlightCard>
                  <SpotlightCard delay={0.05} style={{ padding: 20 }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Gastos Propios</span>
                    <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                      {fmtCents(consolidated.negocioPropio.gastosPen, displayCurrency, rateVenta)}
                    </strong>
                  </SpotlightCard>
                  <SpotlightCard delay={0.1} style={{ padding: 20 }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Ganancia Neta</span>
                    <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8, color: "var(--brand-primary)" }}>
                      {fmtCents(consolidated.negocioPropio.gananciaNetaPen, displayCurrency, rateVenta)}
                    </strong>
                  </SpotlightCard>
                  <SpotlightCard delay={0.15} style={{ padding: 20 }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>Inventario Kárdex (CPP)</span>
                    <strong className="gs-tabular" style={{ display: "block", fontSize: 25, marginTop: 8 }}>
                      {fmtCents(consolidated.negocioPropio.valorInventarioPen, displayCurrency, rateVenta)}
                    </strong>
                  </SpotlightCard>
                </section>

                <SpotlightCard interactive={false} style={{ padding: 24 }}>
                  <div style={{ display: "grid", gap: 16 }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 19 }}>Identidad y Rubro de tu Negocio Independiente</h2>
                      <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                        Rubro 100 % libre (restaurante, retail, servicios, logística, consultoría...).
                      </p>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveArea(propioArea, { nombreVisible: propioName, rubro: propioRubro });
                      }}
                      style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, alignItems: "end" }}
                    >
                      <div className="gs-field">
                        <label htmlFor="propio-name" className="gs-label">Nombre comercial</label>
                        <input id="propio-name" required value={propioName} onChange={(e) => setPropioName(e.target.value)} className="gs-input" />
                      </div>
                      <div className="gs-field">
                        <label htmlFor="propio-rubro" className="gs-label">Rubro / Giro</label>
                        <input id="propio-rubro" value={propioRubro} onChange={(e) => setPropioRubro(e.target.value)} placeholder="Ej. Servicios, Restaurante..." className="gs-input" />
                      </div>
                      <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                        {submitting ? <Loader2 size={16} className="gs-spin" /> : <Check size={16} />}
                        Guardar negocio propio
                      </button>
                    </form>
                  </div>
                </SpotlightCard>
              </motion.div>
            )}

            {/* ==================== 5. NETFLIX-STYLE LIVE BRAND STUDIO ==================== */}
            {section === "BRANDING" && (
              <motion.div
                key="view-branding"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
                style={{ display: "grid", gap: 22 }}
              >
                {/* Logotipo de Marca (PNG, JPG, WebP, SVG) */}
                <SpotlightCard interactive={false} style={{ padding: 24 }}>
                  <div style={{ display: "grid", gap: 18 }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 20 }}>Logotipo de tu Organización</h2>
                      <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                        Sube tu logo en <strong>PNG, JPG, WebP o SVG</strong> (máx. 5 MB). Se mostrará
                        en tu barra lateral, reportes PDF e ícono de app PWA.
                      </p>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 290px), 1fr))",
                        gap: 16,
                      }}
                    >
                      {(
                        [
                          {
                            slot: "claro" as const,
                            title: "Logo Principal",
                            desc: "Usado en tu panel y reportes (recomendado fondo transparente).",
                            url: brand.logoClaroUrl ?? null,
                            previewBg: "#ffffff",
                          },
                          {
                            slot: "oscuro" as const,
                            title: "Logo Modo Oscuro (opcional)",
                            desc: "Si tu logo es oscuro, sube una versión clara para el modo oscuro.",
                            url: brand.logoOscuroUrl ?? null,
                            previewBg: "#0b1120",
                          },
                        ]
                      ).map((box) => {
                        const busy = uploadingSlot === box.slot;
                        return (
                          <div
                            key={box.slot}
                            style={{
                              padding: 16,
                              borderRadius: 16,
                              background: "var(--surface-bg)",
                              border: "1px solid var(--border-line)",
                              display: "flex",
                              alignItems: "center",
                              gap: 16,
                              flexWrap: "wrap",
                            }}
                          >
                            <div
                              style={{
                                width: 72,
                                height: 72,
                                borderRadius: "50%",
                                background: box.url
                                  ? box.previewBg
                                  : "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
                                border: box.url
                                  ? "2px solid color-mix(in srgb, var(--brand-primary) 40%, var(--border-line))"
                                  : "1px solid var(--border-line)",
                                display: "grid",
                                placeItems: "center",
                                overflow: "hidden",
                                padding: 0,
                                color: "var(--brand-on-primary)",
                                fontWeight: 800,
                                fontSize: 20,
                                boxShadow: "var(--shadow-sm)",
                                flexShrink: 0,
                              }}
                            >
                              {box.url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={box.url}
                                  alt={box.title}
                                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                />
                              ) : (
                                brand.nombrePanel.slice(0, 2).toUpperCase()
                              )}
                            </div>

                            <div style={{ flex: "1 1 170px", display: "grid", gap: 6 }}>
                              <strong style={{ fontSize: 15 }}>{box.title}</strong>
                              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{box.desc}</span>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                                <label
                                  className="gs-btn gs-btn-primary gs-btn-sm"
                                  style={{ cursor: busy ? "wait" : "pointer" }}
                                >
                                  {busy ? <Loader2 size={14} className="gs-spin" /> : <Upload size={14} />}
                                  {box.url ? "Cambiar" : "Subir logo"}
                                  <input
                                    type="file"
                                    accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                                    disabled={busy}
                                    style={{ display: "none" }}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0] ?? null;
                                      e.target.value = "";
                                      if (f) setCropSession({ slot: box.slot, file: f });
                                    }}
                                  />
                                </label>
                                {box.url && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleRecropExistingLogo(box.slot, box.url!)}
                                      className="gs-btn gs-btn-secondary gs-btn-sm"
                                    >
                                      <Crop size={14} /> Encuadrar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleRemoveLogo(box.slot)}
                                      className="gs-btn gs-btn-danger gs-btn-sm"
                                    >
                                      <Trash2 size={14} /> Quitar
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </SpotlightCard>

                {/* Netflix-Style Interactive Theme Rail */}
                <SpotlightCard interactive={false} style={{ padding: 24 }}>
                  <div style={{ display: "grid", gap: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                      <div>
                        <h2 style={{ margin: 0, fontSize: 21 }}>Galería de Identidades WCAG AA en Vivo</h2>
                        <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                          Haz clic en cualquier tarjeta para transformar instantáneamente todo tu sistema.
                        </p>
                      </div>
                      {lastContrast !== null && (
                        <span className="gs-badge gs-badge-success">
                          <CheckCircle2 size={14} /> Contraste certificado {lastContrast.toFixed(2)}:1
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))",
                        gap: 14,
                      }}
                    >
                      {presets.map((preset) => {
                        const isSelected =
                          brand.colorPrimario.toLowerCase() === preset.colorPrimario.toLowerCase() &&
                          brand.modo === preset.modo;
                        const bgSurface = preset.modo === "dark" ? "#0b1120" : "#f8fafc";
                        const cardSurface = preset.modo === "dark" ? "#151f38" : "#ffffff";
                        const ink = preset.modo === "dark" ? "#f8fafc" : "#0f172a";

                        return (
                          <motion.button
                            key={preset.id}
                            type="button"
                            whileHover={{ scale: 1.025, y: -4 }}
                            whileTap={{ scale: 0.98 }}
                            transition={SPRING_SNAPPY}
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
                            style={{
                              width: "100%",
                              padding: 14,
                              borderRadius: 18,
                              border: isSelected ? `2px solid ${preset.colorPrimario}` : "1px solid var(--border-line)",
                              background: bgSurface,
                              color: ink,
                              textAlign: "left",
                              cursor: "pointer",
                              display: "grid",
                              gap: 12,
                              boxShadow: isSelected ? `0 16px 32px -10px ${preset.colorPrimario}66` : "var(--shadow-sm)",
                            }}
                          >
                            {/* Mini App Preview inside card */}
                            <div
                              style={{
                                height: 82,
                                borderRadius: 12,
                                background: cardSurface,
                                border: "1px solid rgba(148,163,184,0.2)",
                                padding: 10,
                                display: "grid",
                                gridTemplateColumns: "34px 1fr",
                                gap: 8,
                              }}
                            >
                              <div style={{ borderRadius: 8, background: preset.colorSecundario, padding: 5, display: "grid", gap: 4, alignContent: "start" }}>
                                <span style={{ height: 6, borderRadius: 3, background: preset.colorPrimario }} />
                                <span style={{ height: 4, borderRadius: 3, background: "rgba(255,255,255,0.25)" }} />
                                <span style={{ height: 4, borderRadius: 3, background: "rgba(255,255,255,0.2)" }} />
                              </div>
                              <div style={{ display: "grid", gap: 6, alignContent: "start" }}>
                                <div style={{ display: "flex", gap: 5 }}>
                                  <span style={{ flex: 1, height: 22, borderRadius: 6, background: `${preset.colorPrimario}22`, border: `1px solid ${preset.colorPrimario}55` }} />
                                  <span style={{ flex: 1, height: 22, borderRadius: 6, background: `${preset.colorAcento}22` }} />
                                </div>
                                <span style={{ height: 24, borderRadius: 6, background: `linear-gradient(90deg, ${preset.colorPrimario}, ${preset.colorAcento})` }} />
                              </div>
                            </div>

                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <div>
                                <strong style={{ display: "block", fontSize: 14 }}>{preset.nombre}</strong>
                                <small style={{ opacity: 0.72 }}>Modo {preset.modo === "dark" ? "oscuro" : "claro"}</small>
                              </div>
                              {isSelected && <CheckCircle2 size={18} style={{ color: preset.colorPrimario }} />}
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>

                    {/* Fine-Tuning Studio Form */}
                    <form onSubmit={handleSaveBranding} style={{ display: "grid", gap: 18, paddingTop: 10, borderTop: "1px solid var(--border-line)" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                        <div className="gs-field">
                          <label htmlFor="brand-name" className="gs-label">Nombre visible de tu panel *</label>
                          <input id="brand-name" required minLength={2} maxLength={80} value={brand.nombrePanel} onChange={(e) => setBrand({ ...brand, nombrePanel: e.target.value })} className="gs-input" />
                        </div>
                        <div className="gs-field">
                          <label htmlFor="brand-font" className="gs-label">Tipografía</label>
                          <select id="brand-font" value={brand.tipografia} onChange={(e) => setBrand({ ...brand, tipografia: e.target.value })} className="gs-select">
                            {FONT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                          </select>
                        </div>
                        <div className="gs-field">
                          <span className="gs-label">Atmósfera</span>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            {(
                              [
                                { id: "light", label: "Claro", icon: Sun },
                                { id: "dark", label: "Oscuro", icon: Moon },
                              ] as const
                            ).map((m) => {
                              const Icon = m.icon;
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => switchBrandMode(m.id)}
                                  className={brand.modo === m.id ? "gs-btn gs-btn-primary gs-btn-sm" : "gs-btn gs-btn-secondary gs-btn-sm"}
                                >
                                  <Icon size={15} /> {m.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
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
                                style={{ width: 52, height: 44, padding: 4, borderRadius: 12, border: "1px solid var(--border-line)", background: "var(--surface-card)", cursor: "pointer" }}
                              />
                              <input
                                type="text"
                                value={brand[c.key]}
                                onChange={(e) => {
                                  const next = { ...brand, [c.key]: e.target.value };
                                  setBrand(next);
                                  if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) applyLiveBrandToDocument(next);
                                }}
                                className="gs-input gs-mono"
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Monitor en vivo de contraste WCAG AA + Adecuación inteligente por matiz */}
                      {liveContrast && (
                        <div
                          className={
                            liveContrast.passesWcagAA
                              ? "gs-alert gs-alert-success"
                              : "gs-alert gs-alert-warning"
                          }
                          style={{
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: 14,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 12, flex: "1 1 260px" }}>
                            {liveContrast.passesWcagAA ? (
                              <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
                            ) : (
                              <AlertTriangle size={20} style={{ flexShrink: 0 }} />
                            )}
                            <div style={{ fontSize: 13 }}>
                              {liveContrast.passesWcagAA ? (
                                <>
                                  <strong>Contraste WCAG AA aprobado</strong> · Fondo:{" "}
                                  <span className="gs-tabular">{liveContrast.surfaceRatio.toFixed(2)}:1</span> (mín. 3.0:1) · Botón:{" "}
                                  <span className="gs-tabular">{liveContrast.buttonRatio.toFixed(2)}:1</span> (mín. 4.5:1).
                                </>
                              ) : (
                                <>
                                  <strong>Contraste bajo en modo {brand.modo === "dark" ? "oscuro" : "claro"}</strong>{" "}
                                  (<span className="gs-tabular">{liveContrast.surfaceRatio.toFixed(2)}:1</span>; se requiere ≥ 3.0:1).
                                  {smartAdaptation?.changed && (
                                    <span>
                                      {" "}
                                      Sugerencia conservando tu matiz:{" "}
                                      <code className="gs-mono">{smartAdaptation.adapted}</code> (
                                      <span className="gs-tabular">{smartAdaptation.surfaceRatio.toFixed(2)}:1</span>).
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          {!liveContrast.passesWcagAA && smartAdaptation?.changed && (
                            <button
                              type="button"
                              onClick={() => {
                                const next: BrandingDto = {
                                  ...brand,
                                  colorPrimario: smartAdaptation.adapted,
                                };
                                setBrand(next);
                                applyLiveBrandToDocument(next);
                                pushToast(
                                  "success",
                                  `Tono adecuado a ${smartAdaptation.adapted} conservando tu matiz elegido.`,
                                );
                              }}
                              className="gs-btn gs-btn-primary gs-btn-sm"
                              style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                            >
                              <span
                                style={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: 4,
                                  background: smartAdaptation.adapted,
                                  border: "1px solid rgba(255,255,255,0.5)",
                                }}
                              />
                              Adecuar tono ({smartAdaptation.adapted})
                            </button>
                          )}
                        </div>
                      )}

                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary">
                          {submitting ? <Loader2 size={16} className="gs-spin" /> : <Sparkles size={16} />}
                          Publicar marca definitiva
                        </button>
                      </div>
                    </form>
                  </div>
                </SpotlightCard>
              </motion.div>
            )}

            {/* ==================== 6. DOMINIOS & PWA ==================== */}
            {section === "DOMINIOS" && (
              <motion.div
                key="view-dominios"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
                style={{ display: "grid", gap: 22 }}
              >
                <SpotlightCard interactive={false} style={{ padding: 24 }}>
                  <div style={{ display: "grid", gap: 18 }}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 20 }}>Dominios Propios y HTTPS Automático (Caddy)</h2>
                      <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                        Conecta tu propio dominio apuntando un registro <code>CNAME</code> hacia tu destino oficial:
                      </p>
                    </div>

                    <div
                      style={{
                        padding: "13px 16px",
                        borderRadius: 14,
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
                              <td className="gs-mono" style={{ fontWeight: 600 }}>{d.host}</td>
                              <td><span className="gs-badge gs-badge-neutral">{d.tipo}</span></td>
                              <td>
                                <span className={d.verificado ? "gs-badge gs-badge-success" : "gs-badge gs-badge-warning"}>
                                  {d.verificado ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                                  {d.verificado ? "Verificado (HTTPS activo)" : "Pendiente CNAME"}
                                </span>
                              </td>
                              <td style={{ textAlign: "right" }}>
                                {!d.verificado && (
                                  <button type="button" disabled={submitting} onClick={() => void handleVerifyDomain(d.id)} className="gs-btn gs-btn-secondary gs-btn-sm">
                                    Verificar DNS
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </SpotlightCard>

                {/* Live PWA Phone Icon Preview */}
                <SpotlightCard interactive={false} style={{ padding: 24 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 22, flexWrap: "wrap" }}>
                    <div
                      style={{
                        width: 92,
                        padding: 12,
                        borderRadius: 22,
                        background: "var(--surface-bg)",
                        border: "1px solid var(--border-line)",
                        display: "grid",
                        justifyItems: "center",
                        gap: 6,
                      }}
                    >
                      <div
                        style={{
                          width: 60,
                          height: 60,
                          borderRadius: "50%",
                          background: activeLogoUrl
                            ? "var(--surface-card)"
                            : "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
                          border: activeLogoUrl ? "2px solid color-mix(in srgb, var(--brand-primary) 38%, var(--border-line))" : "none",
                          color: "var(--brand-on-primary)",
                          fontWeight: 800,
                          fontSize: 20,
                          display: "grid",
                          placeItems: "center",
                          overflow: "hidden",
                          padding: 0,
                          boxShadow: activeLogoUrl ? "var(--shadow-sm)" : "var(--shadow-brand)",
                        }}
                      >
                        {activeLogoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={activeLogoUrl}
                            alt={`Ícono PWA ${brand.nombrePanel}`}
                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                          />
                        ) : (
                          brand.nombrePanel.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <span style={{ fontSize: 10, fontWeight: 600, maxWidth: 74, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {brand.nombrePanel}
                      </span>
                    </div>

                    <div style={{ flex: 1, minWidth: 220, display: "grid", gap: 6 }}>
                      <span className="gs-badge gs-badge-brand" style={{ width: "fit-content" }}>
                        <Smartphone size={12} /> PWA Instalable
                      </span>
                      <strong style={{ fontSize: 17 }}>App en pantalla de inicio con tu propia marca</strong>
                      <span style={{ fontSize: 13.5, color: "var(--text-muted)" }}>
                        Tu manifest dinámico (<code>/manifest.webmanifest</code>) adopta automáticamente{" "}
                        <strong>{brand.nombrePanel}</strong> y tus colores. Política estricta{" "}
                        <code>Network-Only</code> en <code>/api/*</code>.
                      </span>
                    </div>

                    <a href="/manifest.webmanifest" target="_blank" rel="noreferrer" className="gs-btn gs-btn-secondary gs-btn-sm">
                      <Download size={15} /> Ver manifest
                    </a>
                  </div>
                </SpotlightCard>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Floating Dock (Apple/iOS HIG style) */}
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
                padding: "5px 6px",
                border: "none",
                borderRadius: 12,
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

      {/* ==================== SLIDE-OVER OPERATIONAL DRAWERS ==================== */}
      <SlideOverDrawer
        open={showProductDrawer}
        onClose={() => setShowProductDrawer(false)}
        title={`Nuevo producto`}
        subtitle={`Área destino: ${activeCatalogArea?.nombreVisible ?? ""}`}
      >
        <form onSubmit={handleCreateProduct} style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12 }}>
            <div className="gs-field">
              <label className="gs-label">Código *</label>
              <input required value={prodCodigo} onChange={(e) => setProdCodigo(e.target.value)} placeholder="P001" className="gs-input gs-mono" />
            </div>
            <div className="gs-field">
              <label className="gs-label">Nombre *</label>
              <input required value={prodNombre} onChange={(e) => setProdNombre(e.target.value)} placeholder="Nombre del artículo" className="gs-input" />
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            <div className="gs-field">
              <label className="gs-label">Unidad</label>
              <input value={prodUnidad} onChange={(e) => setProdUnidad(e.target.value)} className="gs-input" />
            </div>
            <div className="gs-field">
              <label className="gs-label">Stock</label>
              <input type="number" min="0" value={prodStock} onChange={(e) => setProdStock(e.target.value)} className="gs-input gs-tabular" />
            </div>
            <div className="gs-field">
              <label className="gs-label">Mínimo</label>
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
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <button type="button" onClick={() => setShowProductDrawer(false)} className="gs-btn gs-btn-secondary" style={{ flex: 1 }}>
              Cancelar
            </button>
            <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary" style={{ flex: 1.5 }}>
              {submitting ? <Loader2 size={15} className="gs-spin" /> : <Plus size={15} />}
              Guardar producto
            </button>
          </div>
        </form>
      </SlideOverDrawer>

      <SlideOverDrawer
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Ajustar stock — ${adjustTarget?.nombre ?? ""}`}
        subtitle={`Stock actual esperado: ${adjustTarget?.stock ?? 0} (bloqueo optimista)`}
      >
        <form onSubmit={handleAdjustStock} style={{ display: "grid", gap: 14 }}>
          <div className="gs-field">
            <label className="gs-label">Nuevo stock *</label>
            <input type="number" min="0" required value={adjustNewStock} onChange={(e) => setAdjustNewStock(e.target.value)} className="gs-input gs-tabular" />
          </div>
          <div className="gs-field">
            <label className="gs-label">Motivo de auditoría *</label>
            <input required minLength={3} value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Ej. Inventario físico semanal" className="gs-input" />
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <button type="button" onClick={() => setAdjustTarget(null)} className="gs-btn gs-btn-secondary" style={{ flex: 1 }}>Cancelar</button>
            <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary" style={{ flex: 1.5 }}>Aplicar ajuste</button>
          </div>
        </form>
      </SlideOverDrawer>

      <SlideOverDrawer
        open={showSaleDrawer}
        onClose={() => setShowSaleDrawer(false)}
        title="Registrar Venta"
        subtitle="Descuento atómico de stock con idempotencia anti-duplicado"
      >
        {products.length === 0 ? (
          <div className="gs-alert gs-alert-warning">
            <AlertTriangle size={18} />
            <span>Crea al menos un producto en Catálogo & Stock para poder vender.</span>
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
              <select value={saleMetodo} onChange={(e) => setSaleMetodo(e.target.value as typeof saleMetodo)} className="gs-select">
                <option value="EFECTIVO">Efectivo</option>
                <option value="YAPE">Yape / Plin</option>
                <option value="TRANSFERENCIA">Transferencia</option>
                <option value="MIXTO">Mixto (Efectivo + Digital + Deuda)</option>
                <option value="CREDITO">Crédito</option>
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
              <label className="gs-label">Cliente / Detalle</label>
              <input value={saleDetalle} onChange={(e) => setSaleDetalle(e.target.value)} placeholder="Nota opcional" className="gs-input" />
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
              <span style={{ fontSize: 13, fontWeight: 700 }}>Total venta</span>
              <strong className="gs-tabular" style={{ fontSize: 22, color: "var(--brand-primary)" }}>
                S/ {((Number(saleQty) || 0) * (Number(salePrice) || 0)).toFixed(2)}
              </strong>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
              <button type="button" onClick={() => setShowSaleDrawer(false)} className="gs-btn gs-btn-secondary" style={{ flex: 1 }}>Cancelar</button>
              <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary" style={{ flex: 1.5 }}>
                {submitting ? <Loader2 size={15} className="gs-spin" /> : <ShoppingCart size={15} />}
                Confirmar venta
              </button>
            </div>
          </form>
        )}
      </SlideOverDrawer>

      <SlideOverDrawer
        open={showReceiptDrawer}
        onClose={() => setShowReceiptDrawer(false)}
        title="Registrar Entrada / Lote"
        subtitle={
          comunArea
            ? `Proveedor: ${comunArea.proveedorDefecto} · Interés crédito: ${(comunArea.interesCreditoBps / 100).toFixed(2)} %`
            : undefined
        }
      >
        <form onSubmit={handleRegisterReceipt} style={{ display: "grid", gap: 14 }}>
          <div className="gs-field">
            <label className="gs-label">Producto *</label>
            <select required value={recProductId} onChange={(e) => setRecProductId(e.target.value)} className="gs-select">
              <option value="">Selecciona un producto...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.nombre}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="gs-field">
              <label className="gs-label">Cantidad *</label>
              <input type="number" min="1" required value={recQty} onChange={(e) => setRecQty(e.target.value)} className="gs-input gs-tabular" />
            </div>
            <div className="gs-field">
              <label className="gs-label">Modalidad</label>
              <select value={recModalidad} onChange={(e) => setRecModalidad(e.target.value as "CONTADO" | "CREDITO")} className="gs-select">
                <option value="CREDITO">Crédito ({((comunArea?.interesCreditoBps ?? 200) / 100).toFixed(2)} %)</option>
                <option value="CONTADO">Contado (0 %)</option>
              </select>
            </div>
          </div>
          {recModalidad === "CREDITO" && (
            <div className="gs-field">
              <label className="gs-label">Abono inicial (S/)</label>
              <input type="number" step="0.01" min="0" value={recPagoInicial} onChange={(e) => setRecPagoInicial(e.target.value)} className="gs-input gs-tabular" />
            </div>
          )}
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <button type="button" onClick={() => setShowReceiptDrawer(false)} className="gs-btn gs-btn-secondary" style={{ flex: 1 }}>Cancelar</button>
            <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary" style={{ flex: 1.5 }}>Registrar lote</button>
          </div>
        </form>
      </SlideOverDrawer>

      {/* Editor interactivo de recorte circular para logotipos */}
      <CircularLogoCropperModal
        open={Boolean(cropSession)}
        file={cropSession?.file ?? null}
        slotLabel={cropSession?.slot === "oscuro" ? "Logo Modo Oscuro" : "Logo Principal"}
        saving={uploadingSlot !== null}
        onCancel={() => setCropSession(null)}
        onConfirm={async (croppedFile) => {
          if (!cropSession) return;
          await handleLogoUpload(cropSession.slot, croppedFile);
        }}
      />

      {/* Paleta de Comandos Global (Ctrl+K / ⌘K) */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} actions={commandActions} />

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
