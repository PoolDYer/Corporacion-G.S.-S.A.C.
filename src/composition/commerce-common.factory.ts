import crypto from "node:crypto";
import { PostgresSocioUnitOfWork } from "../infrastructure/db/pg-socio-unit-of-work";
import { getAppDbPool } from "../infrastructure/db/pools";
import type { SqlConnectionPool } from "../infrastructure/db/types";
import { CommerceCommonUseCases } from "../modules/commerce-common/application/use-cases/commerce-common.use-cases";
import { PgCommerceRepository } from "../modules/commerce-common/infrastructure/pg/pg-commerce.repository";
import { getComposition } from "./index";

export function createCommerceServices(appPoolOverride?: SqlConnectionPool) {
  const { eventBus, clock } = getComposition();
  const appPool = appPoolOverride ?? getAppDbPool();
  const uow = new PostgresSocioUnitOfWork(appPool);
  const repo = new PgCommerceRepository(uow);
  return {
    commerce: new CommerceCommonUseCases(repo, eventBus, clock, () => crypto.randomUUID()),
  };
}
