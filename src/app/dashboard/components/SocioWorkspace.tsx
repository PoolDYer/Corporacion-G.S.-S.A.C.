"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coins,
  Command,
  Copy,
  Crop,
  FileSpreadsheet,
  FileText,
  Globe,
  Layers,
  Loader2,
  Moon,
  PackagePlus,
  Plus,
  RefreshCw,
  ShoppingCart,
  Smartphone,
  Sparkles,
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
import {
  CommerceCommonPanels,
  type AreaItem,
  type CatalogMetricsItem,
  type CommerceSummaryItem,
  type FinancingRow,
  type ProductItem,
  type StockAlertItem,
} from "./CommerceCommonPanels";
import {
  GenericBusinessPanels,
  type BudgetStatusItem,
  type CategoryItem,
  type GenericSummaryItem,
} from "./GenericBusinessPanels";
import {
  COMUN_SUBMENUS,
  PROPIO_SUBMENUS,
  SidebarFlyoutNav,
  getViewTitle,
  type WorkspaceView,
} from "./SidebarFlyoutNav";

type ConsolidatedTab = "resumen" | "ingresos" | "gastos" | "ganancias";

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

export function SocioWorkspace() {
  const [view, setView] = useState<WorkspaceView>("consolidado");
  const [consolidatedTab, setConsolidatedTab] = useState<ConsolidatedTab>("resumen");
  const [displayCurrency, setDisplayCurrency] = useState<"PEN" | "USD">("PEN");
  const [hostLabel, setHostLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unrecognizedHost, setUnrecognizedHost] = useState(false);
  const [jumpSlug, setJumpSlug] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [cmdOpen, setCmdOpen] = useState(false);

  // Datos generales
  const [consolidated, setConsolidated] = useState<ConsolidatedDto | null>(null);
  const [areas, setAreas] = useState<AreaItem[]>([]);
  const [rateVenta, setRateVenta] = useState<number>(3.75);
  const [rateDate, setRateDate] = useState<string>("");

  // Datos exclusivos Negocio Común
  const [commercePeriod, setCommercePeriod] = useState<"day" | "week" | "month">("month");
  const [commerceSummary, setCommerceSummary] = useState<CommerceSummaryItem | null>(null);
  const [financingItems, setFinancingItems] = useState<FinancingRow[]>([]);
  const [comunProducts, setComunProducts] = useState<ProductItem[]>([]);
  const [comunMetrics, setComunMetrics] = useState<CatalogMetricsItem | null>(null);
  const [comunAlerts, setComunAlerts] = useState<StockAlertItem[]>([]);

  // Datos exclusivos Negocio Propio
  const [genericSummary, setGenericSummary] = useState<GenericSummaryItem | null>(null);
  const [genericCategories, setGenericCategories] = useState<CategoryItem[]>([]);
  const [rubroTemplates, setRubroTemplates] = useState<string[]>([]);
  const [budgets, setBudgets] = useState<BudgetStatusItem[]>([]);
  const [propioProducts, setPropioProducts] = useState<ProductItem[]>([]);
  const [propioMetrics, setPropioMetrics] = useState<CatalogMetricsItem | null>(null);
  const [propioAlerts, setPropioAlerts] = useState<StockAlertItem[]>([]);

  // Marca & Logo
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
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [presets, setPresets] = useState<PresetDto[]>([]);
  const [lastContrast, setLastContrast] = useState<number | null>(null);

  // Dominios
  const [domains, setDomains] = useState<DomainDto[]>([]);
  const [cnameTarget, setCnameTarget] = useState("");
  const [newDomainHost, setNewDomainHost] = useState("");
  const [copiedCname, setCopiedCname] = useState(false);

  // Drawers compartidos con ámbito explícito de área
  const [productDrawerAreaTipo, setProductDrawerAreaTipo] = useState<"COMUN" | "PROPIO" | null>(null);
  const [prodCodigo, setProdCodigo] = useState("");
  const [prodNombre, setProdNombre] = useState("");
  const [prodUnidad, setProdUnidad] = useState("UND");
  const [prodStock, setProdStock] = useState("10");
  const [prodVenta, setProdVenta] = useState("50");
  const [prodCompra, setProdCompra] = useState("30");
  const [prodMin, setProdMin] = useState("5");

  const [adjustTarget, setAdjustTarget] = useState<{
    readonly area: AreaItem;
    readonly product: ProductItem;
  } | null>(null);
  const [adjustNewStock, setAdjustNewStock] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const comunArea = useMemo(() => areas.find((a) => a.tipo === "COMUN") ?? null, [areas]);
  const propioArea = useMemo(() => areas.find((a) => a.tipo === "PROPIO") ?? null, [areas]);

  const productDrawerArea =
    productDrawerAreaTipo === "COMUN"
      ? comunArea
      : productDrawerAreaTipo === "PROPIO"
        ? propioArea
        : null;

  const pushToast = useCallback((kind: "success" | "danger", message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const loadConsolidatedOnly = useCallback(async () => {
    const r = await fetch("/api/consolidated");
    if (r.ok) setConsolidated((await r.json()) as ConsolidatedDto);
  }, []);

  const loadComunData = useCallback(
    async (areaId: string, period: "day" | "week" | "month") => {
      const [catRes, sumRes, finRes] = await Promise.all([
        fetch(`/api/catalog/products?areaId=${encodeURIComponent(areaId)}`),
        fetch(`/api/commerce/summary?areaId=${encodeURIComponent(areaId)}&period=${period}`),
        fetch(`/api/commerce/financing?areaId=${encodeURIComponent(areaId)}`),
      ]);
      if (catRes.ok) {
        const json = (await catRes.json()) as {
          products: ProductItem[];
          metrics: CatalogMetricsItem;
          alerts: StockAlertItem[];
        };
        setComunProducts(json.products);
        setComunMetrics(json.metrics);
        setComunAlerts(json.alerts);
      }
      if (sumRes.ok) {
        setCommerceSummary((await sumRes.json()) as CommerceSummaryItem);
      }
      if (finRes.ok) {
        const json = (await finRes.json()) as { items: FinancingRow[] };
        setFinancingItems(json.items ?? []);
      }
    },
    [],
  );

  const loadPropioData = useCallback(async (areaId: string) => {
    const [catRes, genRes, budRes] = await Promise.all([
      fetch(`/api/catalog/products?areaId=${encodeURIComponent(areaId)}`),
      fetch(`/api/generic/summary?areaId=${encodeURIComponent(areaId)}`),
      fetch(`/api/budgets?areaId=${encodeURIComponent(areaId)}`),
    ]);
    if (catRes.ok) {
      const json = (await catRes.json()) as {
        products: ProductItem[];
        metrics: CatalogMetricsItem;
        alerts: StockAlertItem[];
      };
      setPropioProducts(json.products);
      setPropioMetrics(json.metrics);
      setPropioAlerts(json.alerts);
    }
    if (genRes.ok) {
      const json = (await genRes.json()) as {
        summary: GenericSummaryItem;
        categories: CategoryItem[];
        rubroTemplates: string[];
      };
      setGenericSummary(json.summary);
      setGenericCategories(json.categories ?? []);
      setRubroTemplates(json.rubroTemplates ?? []);
    }
    if (budRes.ok) {
      const json = (await budRes.json()) as { items: BudgetStatusItem[] };
      setBudgets(json.items ?? []);
    }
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
        const aJson = (await areasRes.json()) as { areas: AreaItem[] };
        setAreas(aJson.areas);
        const cArea = aJson.areas.find((a) => a.tipo === "COMUN");
        const pArea = aJson.areas.find((a) => a.tipo === "PROPIO");
        await Promise.all([
          cArea ? loadComunData(cArea.id, "month") : Promise.resolve(),
          pArea ? loadPropioData(pArea.id) : Promise.resolve(),
        ]);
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
  }, [loadComunData, loadPropioData]);

  useEffect(() => {
    setHostLabel(window.location.host);
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (comunArea) void loadComunData(comunArea.id, commercePeriod);
  }, [comunArea, commercePeriod, loadComunData]);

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

  async function handleLogoUpload(file: File | null) {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("slot", "claro");
      const res = await fetch("/api/branding/logo", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as { error?: string; brand?: BrandingDto };
      if (!res.ok || !json.brand) {
        pushToast("danger", json.error ?? "No se pudo subir el logotipo.");
        return;
      }
      setBrand(json.brand);
      setCropFile(null);
      pushToast("success", "Logotipo circular actualizado en todo tu panel (claro y oscuro).");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleRecropExistingLogo(url: string) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      setCropFile(new File([blob], "logo-actual.png", { type: blob.type || "image/png" }));
    } catch {
      pushToast("danger", "No se pudo abrir el logotipo actual para re-encuadrar.");
    }
  }

  async function handleRemoveLogo() {
    setUploadingLogo(true);
    try {
      const res = await fetch("/api/branding/logo", { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string; brand?: BrandingDto };
      if (!res.ok || !json.brand) {
        pushToast("danger", json.error ?? "No se pudo quitar el logotipo.");
        return;
      }
      setBrand(json.brand);
      pushToast("success", "Logotipo removido; se restauraron las iniciales.");
    } finally {
      setUploadingLogo(false);
    }
  }

  const activeLogoUrl = brand.logoClaroUrl ?? brand.logoOscuroUrl ?? null;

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
        pushToast("danger", json.error ?? "Los colores no cumplen contraste WCAG AA.");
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

  async function handleSaveArea(area: AreaItem, payload: Record<string, unknown>) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/areas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ areaId: area.id, ...payload }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; area?: AreaItem };
      if (!res.ok || !json.area) {
        pushToast("danger", json.error ?? "No se pudo actualizar el área.");
        return;
      }
      setAreas((prev) => prev.map((a) => (a.id === json.area!.id ? json.area! : a)));
      pushToast("success", `Configuración de "${json.area.nombreVisible}" guardada.`);
      await loadConsolidatedOnly();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    if (!productDrawerArea) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/catalog/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: productDrawerArea.id,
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
      const createdInComun = productDrawerArea.tipo === "COMUN";
      setProductDrawerAreaTipo(null);
      setProdCodigo("");
      setProdNombre("");
      pushToast("success", `Producto "${prodNombre}" creado en ${productDrawerArea.nombreVisible}.`);
      if (createdInComun) {
        await loadComunData(productDrawerArea.id, commercePeriod);
      } else {
        await loadPropioData(productDrawerArea.id);
      }
      await loadConsolidatedOnly();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdjustStock(e: FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/catalog/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: adjustTarget.area.id,
          productId: adjustTarget.product.id,
          expectedStock: adjustTarget.product.stock,
          newStock: Number(adjustNewStock),
          motivo: adjustReason,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        pushToast("danger", json.error ?? "No se pudo ajustar el stock.");
        return;
      }
      const targetArea = adjustTarget.area;
      const targetName = adjustTarget.product.nombre;
      setAdjustTarget(null);
      setAdjustReason("");
      pushToast("success", `Stock de "${targetName}" actualizado correctamente.`);
      if (targetArea.tipo === "COMUN") {
        await loadComunData(targetArea.id, commercePeriod);
      } else {
        await loadPropioData(targetArea.id);
      }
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
        pushToast(
          "success",
          `DNS verificado. El certificado de seguridad HTTPS se activará automáticamente para ${json.domain.host}.`,
        );
      } else {
        pushToast("danger", "El registro CNAME aún no apunta al destino oficial.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const liveContrast = useMemo(
    () => WcagContrastPolicy.evaluateColorForMode(brand.colorPrimario, brand.modo),
    [brand.colorPrimario, brand.modo],
  );
  const smartAdaptation = useMemo(
    () => WcagContrastPolicy.adaptColorForMode(brand.colorPrimario, brand.modo),
    [brand.colorPrimario, brand.modo],
  );

  const switchBrandMode = useCallback(
    (targetMode: "light" | "dark") => {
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
    },
    [brand, pushToast],
  );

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

  const comunNameLabel = comunArea?.nombreVisible ?? "Negocio Común";
  const propioNameLabel = propioArea?.nombreVisible ?? "Negocio Propio";
  const headerInfo = getViewTitle(view, comunNameLabel, propioNameLabel);

  const commandActions: readonly CommandAction[] = useMemo(
    () => [
      {
        id: "act-sale",
        label: "Registrar nueva venta (Negocio Común)",
        hint: "Ir a Ventas & Pérdidas",
        group: "Acción",
        icon: <ShoppingCart size={16} />,
        onSelect: () => setView("comun:ventas"),
      },
      {
        id: "act-prod-comun",
        label: `Nuevo producto en ${comunNameLabel}`,
        group: "Acción",
        icon: <PackagePlus size={16} />,
        onSelect: () => {
          setView("comun:productos");
          setProductDrawerAreaTipo("COMUN");
        },
      },
      {
        id: "act-prod-propio",
        label: `Nuevo producto en ${propioNameLabel}`,
        group: "Acción",
        icon: <PackagePlus size={16} />,
        onSelect: () => {
          setView("propio:productos");
          setProductDrawerAreaTipo("PROPIO");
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
        group: "Marca",
        icon: brand.modo === "dark" ? <Sun size={16} /> : <Moon size={16} />,
        onSelect: () => switchBrandMode(brand.modo === "dark" ? "light" : "dark"),
      },
      ...COMUN_SUBMENUS.map((s) => ({
        id: `cmd-${s.id}`,
        label: `${comunNameLabel} → ${s.label}`,
        hint: s.desc,
        group: comunNameLabel,
        icon: <s.icon size={16} />,
        onSelect: () => setView(s.id),
      })),
      ...PROPIO_SUBMENUS.map((s) => ({
        id: `cmd-${s.id}`,
        label: `${propioNameLabel} → ${s.label}`,
        hint: s.desc,
        group: propioNameLabel,
        icon: <s.icon size={16} />,
        onSelect: () => setView(s.id),
      })),
      {
        id: "exp-csv",
        label: "Exportar Consolidado Excel / CSV",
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
    [brand.modo, comunNameLabel, displayCurrency, propioNameLabel, rateVenta, switchBrandMode],
  );

  if (loading) {
    return (
      <div className="gs-app-shell">
        <aside className="gs-sidebar">
          <div className="gs-skeleton" style={{ height: 50, marginBottom: 24 }} />
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="gs-skeleton" style={{ height: 42, marginBottom: 8 }} />
          ))}
        </aside>
        <main id="main-content" style={{ padding: 28, display: "grid", gap: 20 }}>
          <div className="gs-skeleton" style={{ height: 64 }} />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
              gap: 16,
            }}
          >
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
                  Dirección actual: {hostLabel}
                </span>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-muted)" }}>
              Cada socio accede desde su propio subdominio o dominio personalizado. Escribe el identificador
              de tu socio para abrir su panel privado.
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
                  <span>Identificador del socio</span>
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
                  Consola Administrador
                </a>
              </div>
            </form>
          </div>
        </SpotlightCard>
      </main>
    );
  }

  // Porcentajes para los sub-reportes consolidados
  const comunIng = centsToMajor(consolidated?.negocioComun.ingresosPen);
  const propioIng = centsToMajor(consolidated?.negocioPropio.ingresosPen);
  const totalIng = comunIng + propioIng;

  const comunGas = centsToMajor(consolidated?.negocioComun.gastosPen);
  const propioGas = centsToMajor(consolidated?.negocioPropio.gastosPen);
  const totalGas = comunGas + propioGas;

  const comunGan = centsToMajor(consolidated?.negocioComun.gananciaNetaPen);
  const propioGan = centsToMajor(consolidated?.negocioPropio.gananciaNetaPen);
  const totalGan = centsToMajor(consolidated?.consolidado.gananciaConsolidadaPen);

  return (
    <div className="gs-app-shell">
      {/* Navegación lateral con menús desplegables hacia la derecha para cada negocio */}
      <SidebarFlyoutNav
        view={view}
        onSelectView={setView}
        brandName={brand.nombrePanel}
        hostLabel={hostLabel}
        activeLogoUrl={activeLogoUrl}
        comunName={comunNameLabel}
        propioName={propioNameLabel}
        rateVenta={rateVenta}
        onOpenCmd={() => setCmdOpen(true)}
        onLogout={() => void handleLogout()}
      />

      {/* Escenario Principal */}
      <div style={{ display: "flex", flexDirection: "column", minWidth: 0, paddingBottom: 88 }}>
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
              {headerInfo.parent && (
                <span
                  style={{
                    display: "block",
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: "var(--brand-primary)",
                  }}
                >
                  {headerInfo.parent}
                </span>
              )}
              <h1 style={{ margin: 0, fontSize: 21 }}>{headerInfo.title}</h1>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {consolidated
                  ? `Período ${consolidated.from} al ${consolidated.to} · Espacio privado`
                  : "Espacio privado"}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {/* Selector de moneda PEN / USD */}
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
                onClick={() => setView("comun:ventas")}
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
            {/* ==================== 1. REPORTES CONSOLIDADOS ==================== */}
            {view === "consolidado" && consolidated && (
              <motion.div
                key="view-consolidado"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
                style={{ display: "grid", gap: 22 }}
              >
                {/* Barra de sub-reportes consolidados en el mismo espacio */}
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
                    aria-label="Reportes consolidados"
                    style={{
                      display: "inline-flex",
                      flexWrap: "wrap",
                      padding: 4,
                      borderRadius: 14,
                      background: "var(--surface-card)",
                      border: "1px solid var(--border-line)",
                      gap: 4,
                    }}
                  >
                    {(
                      [
                        { id: "resumen", label: "Resumen General" },
                        { id: "ingresos", label: "Ingresos Consolidados" },
                        { id: "gastos", label: "Gastos Consolidados" },
                        { id: "ganancias", label: "Ganancias Consolidadas" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={consolidatedTab === t.id}
                        onClick={() => setConsolidatedTab(t.id)}
                        style={{
                          position: "relative",
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: "none",
                          background: "transparent",
                          color:
                            consolidatedTab === t.id
                              ? "var(--brand-on-primary)"
                              : "var(--text-muted)",
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {consolidatedTab === t.id && (
                          <motion.span
                            layoutId="consolidated-subtab-pill"
                            transition={SPRING_SNAPPY}
                            style={{
                              position: "absolute",
                              inset: 0,
                              borderRadius: 10,
                              background: "var(--brand-primary)",
                              zIndex: 0,
                            }}
                          />
                        )}
                        <span style={{ position: "relative", zIndex: 1 }}>{t.label}</span>
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <a href="/api/reports/export?format=xlsx-csv" className="gs-btn gs-btn-secondary gs-btn-sm">
                      <FileSpreadsheet size={15} /> Excel/CSV
                    </a>
                    <a
                      href="/api/reports/export?format=pdf-html"
                      target="_blank"
                      rel="noreferrer"
                      className="gs-btn gs-btn-primary gs-btn-sm"
                    >
                      <FileText size={15} /> PDF con tu Marca
                    </a>
                  </div>
                </div>

                {/* 4 KPIs Consolidados principales */}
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
                      numeric: totalIng,
                      pending: false,
                      sub: `${consolidated.negocioComun.nombre} + ${consolidated.negocioPropio.nombre}`,
                      icon: ArrowUpRight,
                      tint: "var(--status-success-bg)",
                      ink: "var(--status-success-ink)",
                    },
                    {
                      label: "Gastos Consolidados",
                      numeric: totalGas,
                      pending: false,
                      sub: "Costos operativos y compras de ambas áreas",
                      icon: ArrowDownRight,
                      tint: "var(--status-danger-bg)",
                      ink: "var(--status-danger-ink)",
                    },
                    {
                      label: "Ganancias Consolidadas",
                      numeric: totalGan,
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

                {/* Contenido dinámico según pestaña consolidada */}
                {consolidatedTab === "resumen" && (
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
                              Ingresos, gastos y utilidad neta lado a lado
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
                      </div>
                    </SpotlightCard>
                  </section>
                )}

                {consolidatedTab === "ingresos" && (
                  <SpotlightCard interactive={false} style={{ padding: 24 }}>
                    <div style={{ display: "grid", gap: 18 }}>
                      <div>
                        <h2 style={{ margin: 0, fontSize: 19 }}>Desglose de Ingresos Consolidados</h2>
                        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                          Suma total de ventas e ingresos generados por tus dos negocios.
                        </span>
                      </div>
                      {[
                        {
                          name: consolidated.negocioComun.nombre,
                          tag: "Negocio Común",
                          val: comunIng,
                          pct: totalIng > 0 ? (comunIng / totalIng) * 100 : 0,
                          viewTarget: "comun:ventas" as const,
                        },
                        {
                          name: consolidated.negocioPropio.nombre,
                          tag: "Negocio Propio",
                          val: propioIng,
                          pct: totalIng > 0 ? (propioIng / totalIng) * 100 : 0,
                          viewTarget: "propio:ingresos" as const,
                        },
                      ].map((row) => (
                        <div
                          key={row.tag}
                          style={{
                            padding: 16,
                            borderRadius: 14,
                            background: "var(--surface-bg)",
                            border: "1px solid var(--border-line)",
                            display: "grid",
                            gap: 10,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                            <div>
                              <strong>{row.name}</strong>{" "}
                              <span className="gs-badge gs-badge-neutral">{row.tag}</span>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                              <strong className="gs-tabular" style={{ fontSize: 18, color: "#10b981" }}>
                                {fmtAmount(row.val, displayCurrency, rateVenta)}
                              </strong>
                              <button
                                type="button"
                                onClick={() => setView(row.viewTarget)}
                                className="gs-btn gs-btn-secondary gs-btn-sm"
                              >
                                Ver detalle
                              </button>
                            </div>
                          </div>
                          <div style={{ height: 8, borderRadius: 99, background: "var(--surface-card)", overflow: "hidden" }}>
                            <div style={{ width: `${row.pct}%`, height: "100%", background: "#10b981", borderRadius: 99 }} />
                          </div>
                          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                            Aporta el <strong>{row.pct.toFixed(1)} %</strong> de tus ingresos consolidados.
                          </span>
                        </div>
                      ))}
                    </div>
                  </SpotlightCard>
                )}

                {consolidatedTab === "gastos" && (
                  <SpotlightCard interactive={false} style={{ padding: 24 }}>
                    <div style={{ display: "grid", gap: 18 }}>
                      <div>
                        <h2 style={{ margin: 0, fontSize: 19 }}>Desglose de Gastos Consolidados</h2>
                        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                          Control unificado de gastos operativos, fijos y egresos de ambas áreas.
                        </span>
                      </div>
                      {[
                        {
                          name: consolidated.negocioComun.nombre,
                          tag: "Negocio Común",
                          val: comunGas,
                          pct: totalGas > 0 ? (comunGas / totalGas) * 100 : 0,
                          viewTarget: "comun:caja" as const,
                        },
                        {
                          name: consolidated.negocioPropio.nombre,
                          tag: "Negocio Propio",
                          val: propioGas,
                          pct: totalGas > 0 ? (propioGas / totalGas) * 100 : 0,
                          viewTarget: "propio:gastos" as const,
                        },
                      ].map((row) => (
                        <div
                          key={row.tag}
                          style={{
                            padding: 16,
                            borderRadius: 14,
                            background: "var(--surface-bg)",
                            border: "1px solid var(--border-line)",
                            display: "grid",
                            gap: 10,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                            <div>
                              <strong>{row.name}</strong>{" "}
                              <span className="gs-badge gs-badge-neutral">{row.tag}</span>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                              <strong className="gs-tabular" style={{ fontSize: 18, color: "#ef4444" }}>
                                {fmtAmount(row.val, displayCurrency, rateVenta)}
                              </strong>
                              <button
                                type="button"
                                onClick={() => setView(row.viewTarget)}
                                className="gs-btn gs-btn-secondary gs-btn-sm"
                              >
                                Gestionar gastos
                              </button>
                            </div>
                          </div>
                          <div style={{ height: 8, borderRadius: 99, background: "var(--surface-card)", overflow: "hidden" }}>
                            <div style={{ width: `${row.pct}%`, height: "100%", background: "#ef4444", borderRadius: 99 }} />
                          </div>
                          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                            Representa el <strong>{row.pct.toFixed(1)} %</strong> de tus gastos totales.
                          </span>
                        </div>
                      ))}
                    </div>
                  </SpotlightCard>
                )}

                {consolidatedTab === "ganancias" && (
                  <SpotlightCard interactive={false} style={{ padding: 24 }}>
                    <div style={{ display: "grid", gap: 18 }}>
                      <div>
                        <h2 style={{ margin: 0, fontSize: 19 }}>Ganancias Consolidadas por Área</h2>
                        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                          Utilidad neta individual de cada área y resultado consolidado final.
                        </span>
                      </div>
                      <div className="gs-table-wrap">
                        <table className="gs-table">
                          <thead>
                            <tr>
                              <th>Área de negocio</th>
                              <th>Ingresos</th>
                              <th>Gastos</th>
                              <th>Ganancia Neta</th>
                              <th>Margen</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td><strong>{consolidated.negocioComun.nombre}</strong></td>
                              <td className="gs-tabular">{fmtCents(consolidated.negocioComun.ingresosPen, displayCurrency, rateVenta)}</td>
                              <td className="gs-tabular">{fmtCents(consolidated.negocioComun.gastosPen, displayCurrency, rateVenta)}</td>
                              <td className="gs-tabular" style={{ fontWeight: 700, color: "var(--brand-primary)" }}>
                                {fmtCents(consolidated.negocioComun.gananciaNetaPen, displayCurrency, rateVenta)}
                              </td>
                              <td className="gs-tabular">
                                {comunIng > 0 && consolidated.negocioComun.gananciaNetaPen !== null
                                  ? `${((comunGan / comunIng) * 100).toFixed(1)} %`
                                  : "—"}
                              </td>
                            </tr>
                            <tr>
                              <td><strong>{consolidated.negocioPropio.nombre}</strong></td>
                              <td className="gs-tabular">{fmtCents(consolidated.negocioPropio.ingresosPen, displayCurrency, rateVenta)}</td>
                              <td className="gs-tabular">{fmtCents(consolidated.negocioPropio.gastosPen, displayCurrency, rateVenta)}</td>
                              <td className="gs-tabular" style={{ fontWeight: 700, color: "var(--brand-primary)" }}>
                                {fmtCents(consolidated.negocioPropio.gananciaNetaPen, displayCurrency, rateVenta)}
                              </td>
                              <td className="gs-tabular">
                                {propioIng > 0 ? `${((propioGan / propioIng) * 100).toFixed(1)} %` : "—"}
                              </td>
                            </tr>
                            <tr style={{ background: "var(--brand-soft)" }}>
                              <td><strong>TOTAL CONSOLIDADO</strong></td>
                              <td className="gs-tabular" style={{ fontWeight: 700 }}>
                                {fmtCents(consolidated.consolidado.ingresosTotalesPen, displayCurrency, rateVenta)}
                              </td>
                              <td className="gs-tabular" style={{ fontWeight: 700 }}>
                                {fmtCents(consolidated.consolidado.gastosTotalesPen, displayCurrency, rateVenta)}
                              </td>
                              <td className="gs-tabular" style={{ fontWeight: 800, color: "var(--brand-primary)" }}>
                                {fmtCents(consolidated.consolidado.gananciaConsolidadaPen, displayCurrency, rateVenta)}
                              </td>
                              <td className="gs-tabular" style={{ fontWeight: 700 }}>
                                {totalIng > 0 && consolidated.consolidado.gananciaConsolidadaPen !== null
                                  ? `${((totalGan / totalIng) * 100).toFixed(1)} %`
                                  : "—"}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </SpotlightCard>
                )}
              </motion.div>
            )}

            {/* ==================== 2. NEGOCIO COMÚN (8 SUBMÓDULOS) ==================== */}
            {view.startsWith("comun:") && comunArea && (
              <CommerceCommonPanels
                view={view}
                comunArea={comunArea}
                products={comunProducts}
                catalogMetrics={comunMetrics}
                stockAlerts={comunAlerts}
                commercePeriod={commercePeriod}
                onChangePeriod={setCommercePeriod}
                commerceSummary={commerceSummary}
                financingItems={financingItems}
                displayCurrency={displayCurrency}
                rateVenta={rateVenta}
                submitting={submitting}
                onNavigate={setView}
                onRefreshComun={async () => {
                  await Promise.all([
                    loadComunData(comunArea.id, commercePeriod),
                    loadConsolidatedOnly(),
                  ]);
                }}
                onOpenNewProduct={() => setProductDrawerAreaTipo("COMUN")}
                onOpenAdjustStock={(product) => {
                  setAdjustTarget({ area: comunArea, product });
                  setAdjustNewStock(String(product.stock));
                  setAdjustReason("");
                }}
                onSaveArea={handleSaveArea}
                pushToast={pushToast}
              />
            )}

            {/* ==================== 3. NEGOCIO PROPIO (6 SUBMÓDULOS) ==================== */}
            {view.startsWith("propio:") && propioArea && (
              <GenericBusinessPanels
                view={view}
                propioArea={propioArea}
                genericSummary={genericSummary}
                categories={genericCategories}
                rubroTemplates={rubroTemplates}
                products={propioProducts}
                catalogMetrics={propioMetrics}
                stockAlerts={propioAlerts}
                budgets={budgets}
                displayCurrency={displayCurrency}
                rateVenta={rateVenta}
                submitting={submitting}
                onNavigate={setView}
                onRefreshPropio={async () => {
                  await Promise.all([
                    loadPropioData(propioArea.id),
                    loadConsolidatedOnly(),
                  ]);
                }}
                onOpenNewProduct={() => setProductDrawerAreaTipo("PROPIO")}
                onOpenAdjustStock={(product) => {
                  setAdjustTarget({ area: propioArea, product });
                  setAdjustNewStock(String(product.stock));
                  setAdjustReason("");
                }}
                onSaveArea={handleSaveArea}
                pushToast={pushToast}
              />
            )}

            {/* ==================== 4. ESTUDIO DE MARCA ==================== */}
            {view === "branding" && (
              <motion.div
                key="view-branding"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_SMOOTH}
                style={{ display: "grid", gap: 22 }}
              >
                {/* Logotipo Único Circular */}
                <SpotlightCard interactive={false} style={{ padding: 24 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 20,
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 18, flex: "1 1 300px" }}>
                      <div
                        style={{
                          width: 78,
                          height: 78,
                          borderRadius: "50%",
                          background: activeLogoUrl
                            ? "var(--surface-bg)"
                            : "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))",
                          border: activeLogoUrl
                            ? "2px solid color-mix(in srgb, var(--brand-primary) 42%, var(--border-line))"
                            : "1px solid var(--border-line)",
                          display: "grid",
                          placeItems: "center",
                          overflow: "hidden",
                          padding: 0,
                          color: "var(--brand-on-primary)",
                          fontWeight: 800,
                          fontSize: 22,
                          boxShadow: "var(--shadow-sm)",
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

                      <div style={{ display: "grid", gap: 4 }}>
                        <h2 style={{ margin: 0, fontSize: 19 }}>Logotipo de tu Organización</h2>
                        <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                          Sube tu imagen en <strong>PNG, JPG, WebP o SVG</strong> (máx. 5 MB). Se
                          recorta en círculo manteniendo tus proporciones y aplica automáticamente
                          en modo claro, modo oscuro, reportes PDF e ícono de app.
                        </p>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                      <label
                        className="gs-btn gs-btn-primary gs-btn-sm"
                        style={{ cursor: uploadingLogo ? "wait" : "pointer" }}
                      >
                        {uploadingLogo ? <Loader2 size={15} className="gs-spin" /> : <Upload size={15} />}
                        {activeLogoUrl ? "Cambiar logo" : "Subir logo"}
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                          disabled={uploadingLogo}
                          style={{ display: "none" }}
                          onChange={(e) => {
                            const f = e.target.files?.[0] ?? null;
                            e.target.value = "";
                            if (f) setCropFile(f);
                          }}
                        />
                      </label>
                      {activeLogoUrl && (
                        <>
                          <button
                            type="button"
                            disabled={uploadingLogo}
                            onClick={() => void handleRecropExistingLogo(activeLogoUrl)}
                            className="gs-btn gs-btn-secondary gs-btn-sm"
                          >
                            <Crop size={15} /> Encuadrar
                          </button>
                          <button
                            type="button"
                            disabled={uploadingLogo}
                            onClick={() => void handleRemoveLogo()}
                            className="gs-btn gs-btn-danger gs-btn-sm"
                          >
                            <Trash2 size={15} /> Quitar
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </SpotlightCard>

                {/* Galería de Temas */}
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

                    <form onSubmit={handleSaveBranding} style={{ display: "grid", gap: 18, paddingTop: 10, borderTop: "1px solid var(--border-line)" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 14 }}>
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

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 190px), 1fr))", gap: 14 }}>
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

                      {liveContrast && (
                        <div
                          className={liveContrast.passesWcagAA ? "gs-alert gs-alert-success" : "gs-alert gs-alert-warning"}
                          style={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 12, flex: "1 1 260px" }}>
                            {liveContrast.passesWcagAA ? <CheckCircle2 size={20} style={{ flexShrink: 0 }} /> : <AlertTriangle size={20} style={{ flexShrink: 0 }} />}
                            <div style={{ fontSize: 13 }}>
                              {liveContrast.passesWcagAA ? (
                                <>
                                  <strong>Contraste WCAG AA aprobado</strong> · Fondo:{" "}
                                  <span className="gs-tabular">{liveContrast.surfaceRatio.toFixed(2)}:1</span> · Botón:{" "}
                                  <span className="gs-tabular">{liveContrast.buttonRatio.toFixed(2)}:1</span>.
                                </>
                              ) : (
                                <>
                                  <strong>Contraste bajo en modo {brand.modo === "dark" ? "oscuro" : "claro"}</strong>{" "}
                                  (<span className="gs-tabular">{liveContrast.surfaceRatio.toFixed(2)}:1</span>).
                                  {smartAdaptation?.changed && (
                                    <span>
                                      {" "}Sugerencia conservando tu matiz:{" "}
                                      <code className="gs-mono">{smartAdaptation.adapted}</code>.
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
                                const next: BrandingDto = { ...brand, colorPrimario: smartAdaptation.adapted };
                                setBrand(next);
                                applyLiveBrandToDocument(next);
                                pushToast("success", `Tono adecuado a ${smartAdaptation.adapted} conservando tu matiz elegido.`);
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

            {/* ==================== 5. DOMINIOS & APP ==================== */}
            {view === "dominios" && (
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
                      <h2 style={{ margin: 0, fontSize: 20 }}>Dominios Propios y Seguridad HTTPS</h2>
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
                            <th>Dominio</th>
                            <th>Tipo</th>
                            <th>Estado HTTPS / DNS</th>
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
                            alt={`Ícono app ${brand.nombrePanel}`}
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
                        <Smartphone size={12} /> App Instalable
                      </span>
                      <strong style={{ fontSize: 17 }}>Tu panel en la pantalla de inicio con tu propia marca</strong>
                      <span style={{ fontSize: 13.5, color: "var(--text-muted)" }}>
                        Instala el sistema en tu celular o computadora usando el menú del navegador
                        (“Agregar a pantalla de inicio”). Mostrará automáticamente el nombre y logotipo
                        de <strong>{brand.nombrePanel}</strong> y mantendrá tus cifras siempre
                        actualizadas en vivo.
                      </span>
                    </div>
                  </div>
                </SpotlightCard>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* ==================== DRAWERS DE PRODUCTO Y AJUSTE DE STOCK ==================== */}
      <SlideOverDrawer
        open={Boolean(productDrawerArea)}
        onClose={() => setProductDrawerAreaTipo(null)}
        title="Nuevo producto"
        subtitle={`Área destino: ${productDrawerArea?.nombreVisible ?? ""}`}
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
              <label className="gs-label">Precio compra / costo (S/)</label>
              <input type="number" step="0.01" min="0" value={prodCompra} onChange={(e) => setProdCompra(e.target.value)} className="gs-input gs-tabular" />
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <button type="button" onClick={() => setProductDrawerAreaTipo(null)} className="gs-btn gs-btn-secondary" style={{ flex: 1 }}>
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
        title={`Ajustar stock — ${adjustTarget?.product.nombre ?? ""}`}
        subtitle={`Área: ${adjustTarget?.area.nombreVisible ?? ""} · Stock actual: ${adjustTarget?.product.stock ?? 0}`}
      >
        <form onSubmit={handleAdjustStock} style={{ display: "grid", gap: 14 }}>
          <div className="gs-field">
            <label className="gs-label">Nuevo stock *</label>
            <input type="number" min="0" required value={adjustNewStock} onChange={(e) => setAdjustNewStock(e.target.value)} className="gs-input gs-tabular" />
          </div>
          <div className="gs-field">
            <label className="gs-label">Motivo del ajuste *</label>
            <input required minLength={3} value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Ej. Inventario físico semanal" className="gs-input" />
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <button type="button" onClick={() => setAdjustTarget(null)} className="gs-btn gs-btn-secondary" style={{ flex: 1 }}>Cancelar</button>
            <button type="submit" disabled={submitting} className="gs-btn gs-btn-primary" style={{ flex: 1.5 }}>Aplicar ajuste</button>
          </div>
        </form>
      </SlideOverDrawer>

      <CircularLogoCropperModal
        open={Boolean(cropFile)}
        file={cropFile}
        slotLabel="Logotipo de tu Organización"
        saving={uploadingLogo}
        onCancel={() => setCropFile(null)}
        onConfirm={async (croppedFile) => {
          await handleLogoUpload(croppedFile);
        }}
      />

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} actions={commandActions} />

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
