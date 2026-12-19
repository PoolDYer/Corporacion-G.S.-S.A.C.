import {
  ValidationError,
  err,
  ok,
  type AreaId,
  type DomainError,
  type Result,
  type TenantId,
} from "../../../shared-kernel";
import type { SocioBranding } from "../../branding-domains/public-api";
import type {
  BudgetStatusItem,
  ConsolidatedSocioReport,
  ExportedArtifact,
  IBudgetsAnalyticsRepository,
  IReportExporter,
} from "../domain/budgets-analytics.domain";

const PERIOD_REGEX = /^\d{4}-\d{2}$/;

export class BudgetsAnalyticsUseCases {
  constructor(
    private readonly repo: IBudgetsAnalyticsRepository,
    private readonly exporters: readonly IReportExporter[],
    private readonly nextUuid: () => string,
  ) {}

  async setBudget(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly categoriaId: string;
    readonly periodo: string;
    readonly montoPen: bigint;
  }): Promise<Result<{ readonly presupuestoId: string }, DomainError>> {
    if (!PERIOD_REGEX.test(input.periodo)) {
      return err(new ValidationError("El período debe tener formato AAAA-MM."));
    }
    if (input.montoPen <= 0n) {
      return err(new ValidationError("El monto del presupuesto debe ser mayor a cero."));
    }
    const saved = await this.repo.upsertBudget({
      id: this.nextUuid(),
      ...input,
    });
    return ok(saved);
  }

  async evaluateBudgets(
    socioId: TenantId,
    areaId: AreaId,
    periodo: string,
  ): Promise<readonly BudgetStatusItem[]> {
    return this.repo.evaluateAndRecordAlerts({
      socioId,
      areaId,
      periodo,
      nextUuid: this.nextUuid,
    });
  }

  async getConsolidatedReport(input: {
    readonly socioId: TenantId;
    readonly from: string;
    readonly to: string;
    readonly displayCurrency?: "PEN" | "USD";
    readonly exchangeRateUsed?: number;
  }): Promise<ConsolidatedSocioReport> {
    const totals = await this.repo.getConsolidatedTotals({
      socioId: input.socioId,
      from: input.from,
      to: input.to,
    });
    const gananciaConsolidadaPen =
      totals.comunGananciaPen === null
        ? null
        : totals.comunGananciaPen + totals.propioGananciaPen;

    return {
      from: input.from,
      to: input.to,
      displayCurrency: input.displayCurrency ?? "PEN",
      exchangeRateUsed: input.exchangeRateUsed ?? 1,
      negocioComun: {
        nombre: totals.comunNombre,
        ingresosPen: totals.comunIngresosPen,
        gastosPen: totals.comunGastosPen,
        gananciaNetaPen: totals.comunGananciaPen,
        pendienteCostos: totals.comunPendienteCostos,
      },
      negocioPropio: {
        nombre: totals.propioNombre,
        ingresosPen: totals.propioIngresosPen,
        gastosPen: totals.propioGastosPen,
        gananciaNetaPen: totals.propioGananciaPen,
        valorInventarioPen: totals.propioInventarioPen,
      },
      consolidado: {
        ingresosTotalesPen: totals.comunIngresosPen + totals.propioIngresosPen,
        gastosTotalesPen: totals.comunGastosPen + totals.propioGastosPen,
        gananciaConsolidadaPen,
      },
    };
  }

  exportReport(
    format: IReportExporter["format"],
    report: ConsolidatedSocioReport,
    branding: SocioBranding,
  ): Result<ExportedArtifact, DomainError> {
    const strategy = this.exporters.find((e) => e.format === format);
    if (!strategy) {
      return err(new ValidationError(`Formato de exportación no soportado: ${format}`));
    }
    return ok(strategy.export(report, branding));
  }
}
