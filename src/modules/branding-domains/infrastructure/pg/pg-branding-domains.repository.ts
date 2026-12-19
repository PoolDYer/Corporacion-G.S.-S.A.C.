import dns from "node:dns/promises";
import {
  ConflictError,
  NotFoundError,
  asTenantId,
  err,
  ok,
  type ISocioUnitOfWork,
  type Result,
  type TenantId,
} from "../../../../shared-kernel";
import type { SqlConnectionPool } from "../../../../infrastructure/db/types";
import type {
  CustomDomainRecord,
  ResolvedTenantByHost,
  SocioBranding,
} from "../../domain/entities/branding";
import type {
  IBrandingRepository,
  IDnsCnameVerifier,
  IDomainRepository,
  ITenantHostCache,
} from "../../domain/ports/branding-domains.ports";

interface ResolvedRow {
  readonly socio_id: string;
  readonly slug: string;
  readonly nombre_comercial: string;
  readonly estado: "ACTIVO" | "SUSPENDIDO";
  readonly host: string;
  readonly nombre_panel: string;
  readonly logo_claro_url: string | null;
  readonly logo_oscuro_url: string | null;
  readonly icono_pwa_url: string | null;
  readonly color_primario: string;
  readonly color_secundario: string;
  readonly color_acento: string;
  readonly tipografia: string;
  readonly modo: "light" | "dark";
}

interface BrandRow {
  readonly socio_id: string;
  readonly nombre_panel: string;
  readonly logo_claro_url: string | null;
  readonly logo_oscuro_url: string | null;
  readonly icono_pwa_url: string | null;
  readonly color_primario: string;
  readonly color_secundario: string;
  readonly color_acento: string;
  readonly tipografia: string;
  readonly modo: "light" | "dark";
}

interface DomainRow {
  readonly id: string;
  readonly socio_id: string;
  readonly host: string;
  readonly tipo: "SUBDOMINIO" | "PROPIO";
  readonly verificado: boolean;
  readonly verificado_en: string | Date | null;
}

function mapBrand(r: BrandRow): SocioBranding {
  const tid = asTenantId(r.socio_id);
  if (!tid.ok) throw new Error("socio_id inválido en marca.");
  return {
    socioId: tid.value,
    nombrePanel: r.nombre_panel,
    logoClaroUrl: r.logo_claro_url,
    logoOscuroUrl: r.logo_oscuro_url,
    iconoPwaUrl: r.icono_pwa_url,
    colorPrimario: r.color_primario.trim(),
    colorSecundario: r.color_secundario.trim(),
    colorAcento: r.color_acento.trim(),
    tipografia: r.tipografia,
    modo: r.modo,
  };
}

function mapDomain(r: DomainRow): CustomDomainRecord {
  const tid = asTenantId(r.socio_id);
  if (!tid.ok) throw new Error("socio_id inválido en dominio.");
  return {
    id: r.id,
    socioId: tid.value,
    host: r.host,
    tipo: r.tipo,
    verificado: r.verificado,
    verificadoEn:
      r.verificado_en instanceof Date
        ? r.verificado_en.toISOString()
        : (r.verificado_en ?? null),
  };
}

export class PgBrandingRepository implements IBrandingRepository {
  constructor(
    private readonly platformPool: SqlConnectionPool,
    private readonly uow: ISocioUnitOfWork,
  ) {}

  async resolveByHost(host: string): Promise<ResolvedTenantByHost | null> {
    const { rows } = await this.platformPool.query<ResolvedRow>(
      `SELECT
         s.id AS socio_id,
         s.slug,
         s.nombre_comercial,
         s.estado,
         d.host,
         m.nombre_panel,
         m.logo_claro_url,
         m.logo_oscuro_url,
         m.icono_pwa_url,
         m.color_primario,
         m.color_secundario,
         m.color_acento,
         m.tipografia,
         m.modo
       FROM dominio d
       JOIN socio s ON s.id = d.socio_id
       JOIN marca m ON m.socio_id = s.id
       WHERE d.host = $1 AND d.verificado = true
       LIMIT 1`,
      [host],
    );
    const row = rows[0];
    if (!row) return null;
    const tid = asTenantId(row.socio_id);
    if (!tid.ok) return null;
    return {
      socioId: tid.value,
      slug: row.slug,
      nombreComercial: row.nombre_comercial,
      estado: row.estado,
      host: row.host,
      brand: mapBrand(row),
    };
  }

  async getBranding(socioId: TenantId): Promise<SocioBranding | null> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<BrandRow>(
        `SELECT socio_id, nombre_panel, logo_claro_url, logo_oscuro_url, icono_pwa_url,
                color_primario, color_secundario, color_acento, tipografia, modo
         FROM marca WHERE socio_id = $1`,
        [socioId],
      );
      return rows[0] ? mapBrand(rows[0]) : null;
    });
  }

  async updateBranding(brand: SocioBranding): Promise<SocioBranding> {
    return this.uow.run(brand.socioId, async (tx) => {
      const { rows } = await tx.query<BrandRow>(
        `UPDATE marca
         SET nombre_panel = $2,
             logo_claro_url = $3,
             logo_oscuro_url = $4,
             icono_pwa_url = $5,
             color_primario = $6,
             color_secundario = $7,
             color_acento = $8,
             tipografia = $9,
             modo = $10,
             updated_at = now()
         WHERE socio_id = $1
         RETURNING socio_id, nombre_panel, logo_claro_url, logo_oscuro_url, icono_pwa_url,
                   color_primario, color_secundario, color_acento, tipografia, modo`,
        [
          brand.socioId,
          brand.nombrePanel,
          brand.logoClaroUrl,
          brand.logoOscuroUrl,
          brand.iconoPwaUrl,
          brand.colorPrimario,
          brand.colorSecundario,
          brand.colorAcento,
          brand.tipografia,
          brand.modo,
        ],
      );
      return mapBrand(rows[0]!);
    });
  }
}

export class PgDomainRepository implements IDomainRepository {
  constructor(
    private readonly platformPool: SqlConnectionPool,
    private readonly uow: ISocioUnitOfWork,
  ) {}

  async listDomains(socioId: TenantId): Promise<readonly CustomDomainRecord[]> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<DomainRow>(
        "SELECT id, socio_id, host, tipo, verificado, verificado_en FROM dominio ORDER BY tipo ASC, created_at ASC",
      );
      return rows.map(mapDomain);
    });
  }

  async registerCustomDomain(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly host: string;
  }): Promise<Result<CustomDomainRecord, ConflictError>> {
    try {
      const created = await this.uow.run(input.socioId, async (tx) => {
        const { rows } = await tx.query<DomainRow>(
          `INSERT INTO dominio (id, socio_id, host, tipo, verificado)
           VALUES ($1, $2, $3, 'PROPIO', false)
           RETURNING id, socio_id, host, tipo, verificado, verificado_en`,
          [input.id, input.socioId, input.host],
        );
        return mapDomain(rows[0]!);
      });
      return ok(created);
    } catch (error) {
      if ((error as { code?: string })?.code === "23505") {
        return err(new ConflictError(`El dominio "${input.host}" ya se encuentra registrado.`));
      }
      throw error;
    }
  }

  async markDomainVerified(
    socioId: TenantId,
    domainId: string,
  ): Promise<Result<CustomDomainRecord, NotFoundError>> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<DomainRow>(
        `UPDATE dominio
         SET verificado = true, verificado_en = now()
         WHERE id = $1 AND tipo = 'PROPIO'
         RETURNING id, socio_id, host, tipo, verificado, verificado_en`,
        [domainId],
      );
      if (!rows[0]) return err(new NotFoundError("Dominio propio no encontrado."));
      return ok(mapDomain(rows[0]));
    });
  }

  async isHostAuthorizedForTls(host: string): Promise<boolean> {
    const { rows } = await this.platformPool.query<{ ok: number }>(
      `SELECT 1 AS ok
       FROM dominio d
       JOIN socio s ON s.id = d.socio_id
       WHERE d.host = $1 AND d.verificado = true
       LIMIT 1`,
      [host],
    );
    return rows.length === 1;
  }
}

export class NodeDnsCnameVerifier implements IDnsCnameVerifier {
  async pointsToExpectedTarget(host: string, expectedCnameTarget: string): Promise<boolean> {
    try {
      const records = await dns.resolveCname(host);
      const expected = expectedCnameTarget.trim().toLowerCase().replace(/\.$/, "");
      return records.some((r) => r.trim().toLowerCase().replace(/\.$/, "") === expected);
    } catch {
      return false;
    }
  }
}

export class LruTenantHostCache implements ITenantHostCache {
  private readonly store = new Map<string, { value: ResolvedTenantByHost; expiresAt: number }>();

  constructor(
    private readonly ttlMs = 60_000,
    private readonly maxEntries = 500,
  ) {}

  get(host: string): ResolvedTenantByHost | undefined {
    const entry = this.store.get(host);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(host);
      return undefined;
    }
    return entry.value;
  }

  set(host: string, value: ResolvedTenantByHost): void {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(host, { value, expiresAt: Date.now() + this.ttlMs });
  }

  invalidateSocio(socioId: string): void {
    for (const [host, entry] of this.store.entries()) {
      if (entry.value.socioId === socioId) {
        this.store.delete(host);
      }
    }
  }
}
