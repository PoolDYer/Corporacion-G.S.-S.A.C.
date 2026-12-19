import crypto from "node:crypto";
import { PostgresSocioUnitOfWork } from "../infrastructure/db/pg-socio-unit-of-work";
import { getAppDbPool } from "../infrastructure/db/pools";
import type { SqlConnectionPool } from "../infrastructure/db/types";
import { AreasCatalogUseCases } from "../modules/areas-catalog/application/use-cases/areas-catalog.use-cases";
import { PgAreasCatalogRepository } from "../modules/areas-catalog/infrastructure/pg/pg-areas-catalog.repository";
import {
  FreezeCurrencyAmountUseCase,
  SyncDailyExchangeRateUseCase,
} from "../modules/currency/application/currency.use-cases";
import {
  BcrpExchangeRateAcl,
  PgExchangeRateRepository,
} from "../modules/currency/infrastructure/pg-currency.repository";
import { getComposition } from "./index";

export function createCatalogCurrencyServices(appPoolOverride?: SqlConnectionPool) {
  const { eventBus, clock } = getComposition();
  const appPool = appPoolOverride ?? getAppDbPool();
  const uow = new PostgresSocioUnitOfWork(appPool);

  const catalogRepo = new PgAreasCatalogRepository(uow);
  const rateRepo = new PgExchangeRateRepository(appPool);
  const bcrpAcl = new BcrpExchangeRateAcl();

  return {
    catalog: new AreasCatalogUseCases(catalogRepo, eventBus, clock, () => crypto.randomUUID()),
    syncExchangeRate: new SyncDailyExchangeRateUseCase(bcrpAcl, rateRepo, clock),
    freezeMoney: new FreezeCurrencyAmountUseCase(rateRepo, clock),
    rateRepo,
  };
}
