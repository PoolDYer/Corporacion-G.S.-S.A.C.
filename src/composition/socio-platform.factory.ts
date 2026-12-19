import crypto from "node:crypto";
import { ScryptPasswordHasher } from "../infrastructure/crypto/scrypt-hasher";
import { PostgresSocioUnitOfWork } from "../infrastructure/db/pg-socio-unit-of-work";
import { getAppDbPool, getPlatformAdminDbPool } from "../infrastructure/db/pools";
import type { SqlConnectionPool } from "../infrastructure/db/types";
import {
  AuthorizeCaddyDomainUseCase,
  ManageCustomDomainsUseCase,
  ResolveTenantByHostUseCase,
  UpdateBrandingUseCase,
} from "../modules/branding-domains/application/use-cases/branding-domains.use-cases";
import {
  LruTenantHostCache,
  NodeDnsCnameVerifier,
  PgBrandingRepository,
  PgDomainRepository,
} from "../modules/branding-domains/infrastructure/pg/pg-branding-domains.repository";
import { ChangePasswordUseCase } from "../modules/identity-access/application/use-cases/change-password.use-case";
import { LoginSocioUserUseCase } from "../modules/identity-access/application/use-cases/login-socio-user.use-case";
import { ManageCollaboratorsUseCase } from "../modules/identity-access/application/use-cases/manage-collaborators.use-case";
import {
  PgLoginRateLimiter,
  PgSocioAuthRepository,
} from "../modules/identity-access/infrastructure/pg/pg-socio-auth.repository";
import { PLATFORM_ADMIN_EVENTS } from "../modules/platform-admin/public-api";
import { getComposition } from "./index";

const globalCache = globalThis as unknown as {
  gsTenantHostCache?: LruTenantHostCache;
  gsCacheSubscribed?: boolean;
};

export function getTenantHostCache(): LruTenantHostCache {
  if (!globalCache.gsTenantHostCache) {
    globalCache.gsTenantHostCache = new LruTenantHostCache();
  }
  if (!globalCache.gsCacheSubscribed) {
    const { eventBus } = getComposition();
    eventBus.subscribe(PLATFORM_ADMIN_EVENTS.SOCIO_SUSPENDED, (e) => {
      globalCache.gsTenantHostCache?.invalidateSocio(e.socioId);
    });
    eventBus.subscribe(PLATFORM_ADMIN_EVENTS.SOCIO_REACTIVATED, (e) => {
      globalCache.gsTenantHostCache?.invalidateSocio(e.socioId);
    });
    globalCache.gsCacheSubscribed = true;
  }
  return globalCache.gsTenantHostCache;
}

export function createSocioAccessServices(overrides?: {
  readonly appPool?: SqlConnectionPool;
  readonly platformPool?: SqlConnectionPool;
}) {
  const { eventBus, clock } = getComposition();
  const appPool = overrides?.appPool ?? getAppDbPool();
  const platformPool = overrides?.platformPool ?? getPlatformAdminDbPool();
  const uow = new PostgresSocioUnitOfWork(appPool);
  const hasher = new ScryptPasswordHasher();
  const cache = getTenantHostCache();
  const nextUuid = () => crypto.randomUUID();

  const authRepo = new PgSocioAuthRepository(uow);
  const rateLimiter = new PgLoginRateLimiter(appPool);
  const brandingRepo = new PgBrandingRepository(platformPool, uow);
  const domainRepo = new PgDomainRepository(platformPool, uow);
  const dnsVerifier = new NodeDnsCnameVerifier();

  const baseDomain = process.env.APP_DOMAIN ?? "corporaciongs.local";
  const adminHost = process.env.PLATFORM_ADMIN_HOST ?? `admin.${baseDomain}`;

  return {
    uow,
    hasher,
    authRepo,
    brandingRepo,
    domainRepo,
    resolveTenant: new ResolveTenantByHostUseCase(brandingRepo, cache),
    updateBranding: new UpdateBrandingUseCase(brandingRepo, cache, eventBus, clock),
    manageDomains: new ManageCustomDomainsUseCase(domainRepo, dnsVerifier, nextUuid),
    authorizeCaddy: new AuthorizeCaddyDomainUseCase(domainRepo, adminHost),
    loginSocio: new LoginSocioUserUseCase(authRepo, hasher, rateLimiter, clock),
    changePassword: new ChangePasswordUseCase(authRepo, hasher),
    manageCollaborators: new ManageCollaboratorsUseCase(authRepo, hasher, nextUuid),
  };
}
