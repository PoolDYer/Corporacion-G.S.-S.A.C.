import type { ConflictError, NotFoundError, Result, TenantId } from "../../../../shared-kernel";
import type {
  CustomDomainRecord,
  ResolvedTenantByHost,
  SocioBranding,
} from "../entities/branding";

export interface IBrandingRepository {
  resolveByHost(host: string): Promise<ResolvedTenantByHost | null>;
  getBranding(socioId: TenantId): Promise<SocioBranding | null>;
  updateBranding(brand: SocioBranding): Promise<SocioBranding>;
}

export interface IDomainRepository {
  listDomains(socioId: TenantId): Promise<readonly CustomDomainRecord[]>;
  registerCustomDomain(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly host: string;
  }): Promise<Result<CustomDomainRecord, ConflictError>>;
  markDomainVerified(
    socioId: TenantId,
    domainId: string,
  ): Promise<Result<CustomDomainRecord, NotFoundError>>;
  isHostAuthorizedForTls(host: string): Promise<boolean>;
}

export interface IDnsCnameVerifier {
  pointsToExpectedTarget(host: string, expectedCnameTarget: string): Promise<boolean>;
}

export interface ITenantHostCache {
  get(host: string): ResolvedTenantByHost | undefined;
  set(host: string, value: ResolvedTenantByHost): void;
  invalidateSocio(socioId: string): void;
}
