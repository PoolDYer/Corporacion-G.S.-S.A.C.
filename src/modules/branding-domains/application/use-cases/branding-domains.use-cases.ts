import {
  DomainHost,
  ValidationError,
  err,
  ok,
  type DomainError,
  type IClock,
  type IEventBus,
  type Result,
  type TenantId,
} from "../../../../shared-kernel";
import {
  ALLOWED_FONTS,
  WcagContrastPolicy,
  type CustomDomainRecord,
  type ResolvedTenantByHost,
  type SocioBranding,
} from "../../domain/entities/branding";
import type {
  IBrandingRepository,
  IDnsCnameVerifier,
  IDomainRepository,
  ITenantHostCache,
} from "../../domain/ports/branding-domains.ports";

export class ResolveTenantByHostUseCase {
  constructor(
    private readonly brandingRepo: IBrandingRepository,
    private readonly cache: ITenantHostCache,
  ) {}

  async execute(rawHost: string): Promise<ResolvedTenantByHost | null> {
    const host = rawHost.trim().toLowerCase().split(":")[0] ?? "";
    if (!host) return null;

    const cached = this.cache.get(host);
    if (cached) return cached;

    const resolved = await this.brandingRepo.resolveByHost(host);
    if (resolved) {
      this.cache.set(host, resolved);
    }
    return resolved;
  }
}

export class UpdateBrandingUseCase {
  constructor(
    private readonly brandingRepo: IBrandingRepository,
    private readonly cache: ITenantHostCache,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
  ) {}

  async execute(input: {
    readonly socioId: TenantId;
    readonly nombrePanel: string;
    readonly colorPrimario: string;
    readonly colorSecundario: string;
    readonly colorAcento: string;
    readonly tipografia: string;
    readonly modo: "light" | "dark";
    readonly logoClaroUrl?: string | null;
    readonly logoOscuroUrl?: string | null;
    readonly iconoPwaUrl?: string | null;
  }): Promise<Result<{ readonly brand: SocioBranding; readonly contrastRatio: number }, DomainError>> {
    const nombrePanel = input.nombrePanel.trim();
    if (nombrePanel.length < 2 || nombrePanel.length > 80) {
      return err(new ValidationError("El nombre del panel debe tener entre 2 y 80 caracteres."));
    }
    if (!ALLOWED_FONTS.includes(input.tipografia as (typeof ALLOWED_FONTS)[number])) {
      return err(new ValidationError("Tipografía no permitida."));
    }

    const palette = WcagContrastPolicy.validatePalette({
      colorPrimario: input.colorPrimario,
      colorSecundario: input.colorSecundario,
      colorAcento: input.colorAcento,
      modo: input.modo,
    });
    if (!palette.ok) return palette;

    const current = await this.brandingRepo.getBranding(input.socioId);
    const updated = await this.brandingRepo.updateBranding({
      socioId: input.socioId,
      nombrePanel,
      colorPrimario: palette.value.primary.value,
      colorSecundario: palette.value.secondary.value,
      colorAcento: palette.value.accent.value,
      tipografia: input.tipografia,
      modo: input.modo,
      logoClaroUrl: input.logoClaroUrl !== undefined ? input.logoClaroUrl : (current?.logoClaroUrl ?? null),
      logoOscuroUrl: input.logoOscuroUrl !== undefined ? input.logoOscuroUrl : (current?.logoOscuroUrl ?? null),
      iconoPwaUrl: input.iconoPwaUrl !== undefined ? input.iconoPwaUrl : (current?.iconoPwaUrl ?? null),
    });

    this.cache.invalidateSocio(input.socioId);
    await this.eventBus.publish({
      eventName: "BrandingUpdated",
      occurredAt: this.clock.nowIso(),
      socioId: input.socioId,
      payload: { nombrePanel: updated.nombrePanel, modo: updated.modo },
    });

    return ok({ brand: updated, contrastRatio: palette.value.contrastRatio });
  }
}

export class ManageCustomDomainsUseCase {
  constructor(
    private readonly domainRepo: IDomainRepository,
    private readonly dnsVerifier: IDnsCnameVerifier,
    private readonly nextUuid: () => string,
  ) {}

  async register(socioId: TenantId, rawHost: string): Promise<Result<CustomDomainRecord, DomainError>> {
    const hostRes = DomainHost.create(rawHost);
    if (!hostRes.ok) return hostRes;
    return this.domainRepo.registerCustomDomain({
      id: this.nextUuid(),
      socioId,
      host: hostRes.value.value,
    });
  }

  async verify(input: {
    readonly socioId: TenantId;
    readonly domainId: string;
    readonly expectedCnameTarget: string;
  }): Promise<Result<{ readonly verified: boolean; readonly domain?: CustomDomainRecord }, DomainError>> {
    const domains = await this.domainRepo.listDomains(input.socioId);
    const target = domains.find((d) => d.id === input.domainId);
    if (!target) {
      return err(new ValidationError("Dominio no encontrado en este espacio."));
    }

    const okDns = await this.dnsVerifier.pointsToExpectedTarget(
      target.host,
      input.expectedCnameTarget,
    );
    if (!okDns) {
      return ok({ verified: false, domain: target });
    }

    const updated = await this.domainRepo.markDomainVerified(input.socioId, input.domainId);
    if (!updated.ok) return updated;
    return ok({ verified: true, domain: updated.value });
  }

  async list(socioId: TenantId): Promise<readonly CustomDomainRecord[]> {
    return this.domainRepo.listDomains(socioId);
  }
}

/**
 * Política estricta fail-closed para Caddy On-Demand TLS (RNF-007, MQ-05).
 */
export class AuthorizeCaddyDomainUseCase {
  constructor(
    private readonly domainRepo: IDomainRepository,
    private readonly platformAdminHost: string,
  ) {}

  async execute(rawDomain: string | null): Promise<boolean> {
    if (!rawDomain) return false;
    const hostRes = DomainHost.create(rawDomain);
    if (!hostRes.ok) return false;
    const normalized = hostRes.value.value;

    if (normalized === this.platformAdminHost.toLowerCase()) {
      return true;
    }

    try {
      return await this.domainRepo.isHostAuthorizedForTls(normalized);
    } catch {
      // Fail-closed: ante cualquier error de BD, jamás autorizar emisión de certificado
      return false;
    }
  }
}
