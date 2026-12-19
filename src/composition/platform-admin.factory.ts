import { ScryptPasswordHasher } from "../infrastructure/crypto/scrypt-hasher";
import { getPlatformAdminDbPool } from "../infrastructure/db/pools";
import type { SqlConnectionPool } from "../infrastructure/db/types";
import { AuthenticatePlatformAdminUseCase } from "../modules/platform-admin/application/use-cases/authenticate-platform-admin.use-case";
import { CreateSocioUseCase } from "../modules/platform-admin/application/use-cases/create-socio.use-case";
import { ListSociosUseCase } from "../modules/platform-admin/application/use-cases/list-socios.use-case";
import { ReactivateSocioUseCase } from "../modules/platform-admin/application/use-cases/reactivate-socio.use-case";
import { ResetOwnerPasswordUseCase } from "../modules/platform-admin/application/use-cases/reset-owner-password.use-case";
import { SuspendSocioUseCase } from "../modules/platform-admin/application/use-cases/suspend-socio.use-case";
import { CryptoIdGenerator } from "../modules/platform-admin/infrastructure/crypto/crypto-id-generator";
import { PgPlatformAdminAuthRepository } from "../modules/platform-admin/infrastructure/pg/pg-platform-admin-auth.repository";
import { PgSocioLifecycleRepository } from "../modules/platform-admin/infrastructure/pg/pg-socio-lifecycle.repository";
import { getComposition } from "./index";

export function createPlatformAdminServices(poolOverride?: SqlConnectionPool) {
  const { eventBus, clock } = getComposition();
  const pool = poolOverride ?? getPlatformAdminDbPool();
  const hasher = new ScryptPasswordHasher();
  const idGen = new CryptoIdGenerator();
  const lifecycleRepo = new PgSocioLifecycleRepository(pool);
  const authRepo = new PgPlatformAdminAuthRepository(pool);

  return {
    hasher,
    authRepo,
    authenticate: new AuthenticatePlatformAdminUseCase(authRepo, hasher, clock),
    createSocio: new CreateSocioUseCase(lifecycleRepo, hasher, eventBus, clock, idGen),
    suspendSocio: new SuspendSocioUseCase(lifecycleRepo, eventBus, clock, idGen),
    reactivateSocio: new ReactivateSocioUseCase(lifecycleRepo, eventBus, clock, idGen),
    resetOwnerPassword: new ResetOwnerPasswordUseCase(lifecycleRepo, hasher, eventBus, clock, idGen),
    listSocios: new ListSociosUseCase(lifecycleRepo),
  };
}
