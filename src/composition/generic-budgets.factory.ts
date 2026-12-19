import crypto from "node:crypto";
import { PostgresSocioUnitOfWork } from "../infrastructure/db/pg-socio-unit-of-work";
import { getAppDbPool } from "../infrastructure/db/pools";
import type { SqlConnectionPool } from "../infrastructure/db/types";
import { BudgetsAnalyticsUseCases } from "../modules/budgets-analytics/application/budgets-analytics.use-cases";
import {
  BrandedPdfHtmlExporter,
  SpreadsheetReportExporter,
} from "../modules/budgets-analytics/domain/budgets-analytics.domain";
import { PgBudgetsAnalyticsRepository } from "../modules/budgets-analytics/infrastructure/pg-budgets-analytics.repository";
import { GenericBusinessUseCases } from "../modules/generic-business/application/generic-business.use-cases";
import { PgGenericBusinessRepository } from "../modules/generic-business/infrastructure/pg-generic-business.repository";
import { getComposition } from "./index";

export function createGenericAndBudgetsServices(appPoolOverride?: SqlConnectionPool) {
  const { eventBus, clock } = getComposition();
  const appPool = appPoolOverride ?? getAppDbPool();
  const uow = new PostgresSocioUnitOfWork(appPool);
  const nextUuid = () => crypto.randomUUID();

  const genericRepo = new PgGenericBusinessRepository(uow);
  const budgetsRepo = new PgBudgetsAnalyticsRepository(uow);
  const exporters = [new SpreadsheetReportExporter(), new BrandedPdfHtmlExporter()];

  return {
    generic: new GenericBusinessUseCases(genericRepo, eventBus, clock, nextUuid),
    budgets: new BudgetsAnalyticsUseCases(budgetsRepo, exporters, nextUuid),
  };
}
