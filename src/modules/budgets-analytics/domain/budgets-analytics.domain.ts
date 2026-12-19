import { MoneyCents, type AreaId, type TenantId } from "../../../shared-kernel";
import type { SocioBranding } from "../../branding-domains/public-api";

export type BudgetAlertLevel = "OK" | "WARNING_80" | "EXCEEDED_100";

export interface BudgetStatusItem {
  readonly presupuestoId: string;
  readonly categoriaId: string;
  readonly categoriaNombre: string;
  readonly periodo: string;
  readonly presupuestadoPen: bigint;
  readonly ejecutadoPen: bigint;
  readonly porcentaje: number;
  readonly nivel: BudgetAlertLevel;
}

export interface ConsolidatedSocioReport {
  readonly from: string;
  readonly to: string;
  readonly displayCurrency: "PEN" | "USD";
  readonly exchangeRateUsed: number;
  readonly negocioComun: {
    readonly nombre: string;
    readonly ingresosPen: bigint;
    readonly gastosPen: bigint;
    readonly gananciaNetaPen: bigint | null;
    readonly pendienteCostos: boolean;
  };
  readonly negocioPropio: {
    readonly nombre: string;
    readonly ingresosPen: bigint;
    readonly gastosPen: bigint;
    readonly gananciaNetaPen: bigint;
    readonly valorInventarioPen: bigint;
  };
  readonly consolidado: {
    readonly ingresosTotalesPen: bigint;
    readonly gastosTotalesPen: bigint;
    readonly gananciaConsolidadaPen: bigint | null;
  };
}

export interface ExportedArtifact {
  readonly filename: string;
  readonly contentType: string;
  readonly content: string;
}

/**
 * Strategy Pattern (OCP): nuevos formatos de exportación se agregan sin modificar casos de uso.
 */
export interface IReportExporter {
  readonly format: "xlsx-csv" | "pdf-html";
  export(report: ConsolidatedSocioReport, branding: SocioBranding): ExportedArtifact;
}

export class BudgetThresholdService {
  static evaluate(presupuestadoPen: bigint, ejecutadoPen: bigint): {
    readonly porcentaje: number;
    readonly nivel: BudgetAlertLevel;
  } {
    if (presupuestadoPen <= 0n) return { porcentaje: 0, nivel: "OK" };
    const porcentaje = Number(((Number(ejecutadoPen) / Number(presupuestadoPen)) * 100).toFixed(2));
    if (porcentaje >= 100) return { porcentaje, nivel: "EXCEEDED_100" };
    if (porcentaje >= 80) return { porcentaje, nivel: "WARNING_80" };
    return { porcentaje, nivel: "OK" };
  }
}

/**
 * Protección contra CSV / Excel Formula Injection (RNF-009):
 * neutraliza valores de texto que inicien con =, +, -, @, \t o \r.
 */
export function escapeSpreadsheetFormula(value: string): string {
  const sanitized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escapedQuotes = sanitized.replace(/"/g, '""');
  return `"${escapedQuotes}"`;
}

export class SpreadsheetReportExporter implements IReportExporter {
  readonly format = "xlsx-csv" as const;

  export(report: ConsolidatedSocioReport, branding: SocioBranding): ExportedArtifact {
    const fmt = (cents: bigint | null) =>
      cents === null ? "PENDIENTE" : MoneyCents.fromCents(cents, "PEN").format();
    const rows = [
      [escapeSpreadsheetFormula(branding.nombrePanel), escapeSpreadsheetFormula(`Período ${report.from} a ${report.to}`)],
      ["Área", "Ingresos (PEN)", "Gastos (PEN)", "Ganancia Neta (PEN)"],
      [
        escapeSpreadsheetFormula(report.negocioComun.nombre),
        escapeSpreadsheetFormula(fmt(report.negocioComun.ingresosPen)),
        escapeSpreadsheetFormula(fmt(report.negocioComun.gastosPen)),
        escapeSpreadsheetFormula(fmt(report.negocioComun.gananciaNetaPen)),
      ],
      [
        escapeSpreadsheetFormula(report.negocioPropio.nombre),
        escapeSpreadsheetFormula(fmt(report.negocioPropio.ingresosPen)),
        escapeSpreadsheetFormula(fmt(report.negocioPropio.gastosPen)),
        escapeSpreadsheetFormula(fmt(report.negocioPropio.gananciaNetaPen)),
      ],
      [
        escapeSpreadsheetFormula("CONSOLIDADO INDIVIDUAL"),
        escapeSpreadsheetFormula(fmt(report.consolidado.ingresosTotalesPen)),
        escapeSpreadsheetFormula(fmt(report.consolidado.gastosTotalesPen)),
        escapeSpreadsheetFormula(fmt(report.consolidado.gananciaConsolidadaPen)),
      ],
    ];
    return {
      filename: `reporte-consolidado-${report.from}_${report.to}.csv`,
      contentType: "text/csv; charset=utf-8",
      content: `\uFEFF${rows.map((r) => r.join(",")).join("\n")}\n`,
    };
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export class BrandedPdfHtmlExporter implements IReportExporter {
  readonly format = "pdf-html" as const;

  export(report: ConsolidatedSocioReport, branding: SocioBranding): ExportedArtifact {
    const fmt = (cents: bigint | null) =>
      cents === null ? "Pendiente verificación" : MoneyCents.fromCents(cents, "PEN").format();
    const html = `<!doctype html>
<html lang="es-PE"><head><meta charset="utf-8"><title>${escapeHtml(branding.nombrePanel)} — Reporte</title>
<style>body{font-family:system-ui,sans-serif;color:#0f172a;margin:32px}header{border-bottom:4px solid ${branding.colorPrimario};padding-bottom:12px;margin-bottom:24px}h1{color:${branding.colorPrimario};margin:0}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left}th{background:#f1f5f9}</style></head>
<body><header><h1>${escapeHtml(branding.nombrePanel)}</h1><p>Reporte Consolidado Individual · ${report.from} a ${report.to}</p></header>
<table><thead><tr><th>Área</th><th>Ingresos</th><th>Gastos</th><th>Ganancia Neta</th></tr></thead><tbody>
<tr><td>${escapeHtml(report.negocioComun.nombre)}</td><td>${fmt(report.negocioComun.ingresosPen)}</td><td>${fmt(report.negocioComun.gastosPen)}</td><td>${fmt(report.negocioComun.gananciaNetaPen)}</td></tr>
<tr><td>${escapeHtml(report.negocioPropio.nombre)}</td><td>${fmt(report.negocioPropio.ingresosPen)}</td><td>${fmt(report.negocioPropio.gastosPen)}</td><td>${fmt(report.negocioPropio.gananciaNetaPen)}</td></tr>
<tr><th>CONSOLIDADO INDIVIDUAL</th><th>${fmt(report.consolidado.ingresosTotalesPen)}</th><th>${fmt(report.consolidado.gastosTotalesPen)}</th><th>${fmt(report.consolidado.gananciaConsolidadaPen)}</th></tr>
</tbody></table></body></html>`;
    return {
      filename: `reporte-consolidado-${report.from}_${report.to}.html`,
      contentType: "text/html; charset=utf-8",
      content: html,
    };
  }
}

export interface IBudgetsAnalyticsRepository {
  upsertBudget(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly categoriaId: string;
    readonly periodo: string;
    readonly montoPen: bigint;
  }): Promise<{ readonly presupuestoId: string }>;

  evaluateAndRecordAlerts(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly periodo: string;
    readonly nextUuid: () => string;
  }): Promise<readonly BudgetStatusItem[]>;

  getConsolidatedTotals(input: {
    readonly socioId: TenantId;
    readonly from: string;
    readonly to: string;
  }): Promise<{
    readonly comunNombre: string;
    readonly comunIngresosPen: bigint;
    readonly comunGastosPen: bigint;
    readonly comunGananciaPen: bigint | null;
    readonly comunPendienteCostos: boolean;
    readonly propioNombre: string;
    readonly propioIngresosPen: bigint;
    readonly propioGastosPen: bigint;
    readonly propioGananciaPen: bigint;
    readonly propioInventarioPen: bigint;
  }>;
}
