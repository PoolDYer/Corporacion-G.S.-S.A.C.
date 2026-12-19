import {
  ConflictError,
  NotFoundError,
  err,
  ok,
  type ITransactionContext,
  type Result,
} from "../../../../shared-kernel";
import type { SqlConnectionPool } from "../../../../infrastructure/db/types";
import type {
  ProvisionSocioBundle,
  SocioEventAction,
  SocioEventRecord,
  SocioStatus,
  SocioSummary,
} from "../../domain/entities/socio";
import type { ISocioLifecycleRepository } from "../../domain/ports/platform-admin.ports";

interface SocioSummaryRow {
  readonly id: string;
  readonly nombre_comercial: string;
  readonly slug: string;
  readonly estado: SocioStatus;
  readonly max_colaboradores: number | null;
  readonly suspendido_en: string | Date | null;
  readonly motivo_suspension: string | null;
  readonly primary_host: string | null;
  readonly owner_email: string | null;
  readonly owner_name: string | null;
  readonly created_at: string | Date;
}

function toIso(value: string | Date | null): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function mapSocioRow(row: SocioSummaryRow): SocioSummary {
  return {
    id: row.id,
    nombreComercial: row.nombre_comercial,
    slug: row.slug,
    estado: row.estado,
    maxColaboradores: row.max_colaboradores,
    suspendidoEn: toIso(row.suspendido_en),
    motivoSuspension: row.motivo_suspension,
    primaryHost: row.primary_host ?? "",
    ownerEmail: row.owner_email ?? "",
    ownerName: row.owner_name ?? "",
    createdAt: toIso(row.created_at) ?? "",
  };
}

const SELECT_SOCIO_SUMMARY = `
  SELECT
    s.id,
    s.nombre_comercial,
    s.slug,
    s.estado,
    s.max_colaboradores,
    s.suspendido_en,
    s.motivo_suspension,
    (SELECT d.host FROM dominio d WHERE d.socio_id = s.id AND d.tipo = 'SUBDOMINIO' LIMIT 1) AS primary_host,
    (SELECT u.email FROM usuario u WHERE u.socio_id = s.id AND u.role = 'SOCIO_OWNER' AND u.deleted_at IS NULL LIMIT 1) AS owner_email,
    (SELECT u.name FROM usuario u WHERE u.socio_id = s.id AND u.role = 'SOCIO_OWNER' AND u.deleted_at IS NULL LIMIT 1) AS owner_name,
    s.created_at
  FROM socio s
`;

async function querySocioById(
  tx: Pick<ITransactionContext, "query">,
  socioId: string,
): Promise<SocioSummary | null> {
  const { rows } = await tx.query<SocioSummaryRow>(`${SELECT_SOCIO_SUMMARY} WHERE s.id = $1`, [
    socioId,
  ]);
  return rows[0] ? mapSocioRow(rows[0]) : null;
}

/**
 * Repositorio ejecutado exclusivamente bajo el rol `platform_admin_db`.
 * Nunca consulta tablas financieras ni de inventario.
 */
export class PgSocioLifecycleRepository implements ISocioLifecycleRepository {
  constructor(private readonly platformPool: SqlConnectionPool) {}

  async createProvisionedSocio(
    bundle: ProvisionSocioBundle,
  ): Promise<Result<SocioSummary, ConflictError>> {
    try {
      const summary = await this.platformPool.withTransaction(async (tx) => {
        await tx.query(
          `INSERT INTO socio (id, nombre_comercial, slug, estado, max_colaboradores)
           VALUES ($1, $2, $3, 'ACTIVO', $4)`,
          [bundle.socioId, bundle.nombreComercial, bundle.slug, bundle.maxColaboradores],
        );

        await tx.query(
          `INSERT INTO marca (socio_id, nombre_panel, color_primario, color_secundario, color_acento, tipografia, modo)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            bundle.socioId,
            bundle.brand.nombrePanel,
            bundle.brand.colorPrimario,
            bundle.brand.colorSecundario,
            bundle.brand.colorAcento,
            bundle.brand.tipografia,
            bundle.brand.modo,
          ],
        );

        await tx.query(
          `INSERT INTO dominio (id, socio_id, host, tipo, verificado, verificado_en)
           VALUES ($1, $2, $3, 'SUBDOMINIO', true, now())`,
          [bundle.primaryDomain.id, bundle.socioId, bundle.primaryDomain.host],
        );

        for (const area of bundle.areas) {
          await tx.query(
            `INSERT INTO area (id, socio_id, tipo, motor, nombre_visible, proveedor_defecto, interes_credito_bps, moneda_base)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              area.id,
              bundle.socioId,
              area.tipo,
              area.motor,
              area.nombreVisible,
              area.proveedorDefecto,
              area.interesCreditoBps,
              area.monedaBase,
            ],
          );
        }

        await tx.query(
          `INSERT INTO usuario (id, socio_id, name, email, password_hash, role, active, must_change_password)
           VALUES ($1, $2, $3, $4, $5, 'SOCIO_OWNER', true, true)`,
          [
            bundle.ownerUser.id,
            bundle.socioId,
            bundle.ownerUser.name,
            bundle.ownerUser.email,
            bundle.ownerUser.passwordHash,
          ],
        );

        await tx.query(
          `INSERT INTO socio_evento (id, socio_id, platform_admin_id, accion, motivo)
           VALUES ($1, $2, $3, 'CREADO', $4)`,
          [bundle.eventId, bundle.socioId, bundle.platformAdminId, "Alta inicial de socio"],
        );

        const created = await querySocioById(tx, bundle.socioId);
        if (!created) throw new Error("Error interno al leer socio recién creado.");
        return created;
      });
      return ok(summary);
    } catch (error) {
      const pgCode = (error as { code?: string })?.code;
      if (pgCode === "23505") {
        return err(
          new ConflictError(`Ya existe un socio o dominio registrado con el slug "${bundle.slug}".`),
        );
      }
      throw error;
    }
  }

  async listSocios(): Promise<readonly SocioSummary[]> {
    const { rows } = await this.platformPool.query<SocioSummaryRow>(
      `${SELECT_SOCIO_SUMMARY} ORDER BY s.created_at DESC`,
    );
    return rows.map(mapSocioRow);
  }

  async findSocioById(socioId: string): Promise<SocioSummary | null> {
    return querySocioById(this.platformPool, socioId);
  }

  async listSocioEvents(socioId: string): Promise<readonly SocioEventRecord[]> {
    interface EventRow {
      readonly id: string;
      readonly socio_id: string;
      readonly platform_admin_id: string;
      readonly accion: SocioEventAction;
      readonly motivo: string;
      readonly created_at: string | Date;
    }
    const { rows } = await this.platformPool.query<EventRow>(
      `SELECT id, socio_id, platform_admin_id, accion, motivo, created_at
       FROM socio_evento
       WHERE socio_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [socioId],
    );
    return rows.map((r) => ({
      id: r.id,
      socioId: r.socio_id,
      platformAdminId: r.platform_admin_id,
      accion: r.accion,
      motivo: r.motivo,
      createdAt: toIso(r.created_at) ?? "",
    }));
  }

  async suspendSocioAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly motivo: string;
  }): Promise<Result<{ readonly socio: SocioSummary; readonly revokedSessions: number }, NotFoundError>> {
    return this.platformPool.withTransaction(async (tx) => {
      const updated = await tx.query(
        `UPDATE socio
         SET estado = 'SUSPENDIDO',
             suspendido_en = now(),
             motivo_suspension = $2,
             updated_at = now()
         WHERE id = $1`,
        [input.socioId, input.motivo],
      );
      if (updated.rowCount === 0) {
        return err(new NotFoundError("Socio no encontrado."));
      }

      const deletedSessions = await tx.query("DELETE FROM sesion WHERE socio_id = $1", [
        input.socioId,
      ]);

      await tx.query(
        `INSERT INTO socio_evento (id, socio_id, platform_admin_id, accion, motivo)
         VALUES ($1, $2, $3, 'SUSPENDIDO', $4)`,
        [input.eventId, input.socioId, input.platformAdminId, input.motivo],
      );

      const socio = await querySocioById(tx, input.socioId);
      if (!socio) return err(new NotFoundError("Socio no encontrado."));
      return ok({ socio, revokedSessions: deletedSessions.rowCount });
    });
  }

  async reactivateSocioAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly motivo: string;
  }): Promise<Result<SocioSummary, NotFoundError>> {
    return this.platformPool.withTransaction(async (tx) => {
      const updated = await tx.query(
        `UPDATE socio
         SET estado = 'ACTIVO',
             suspendido_en = NULL,
             motivo_suspension = NULL,
             updated_at = now()
         WHERE id = $1`,
        [input.socioId],
      );
      if (updated.rowCount === 0) {
        return err(new NotFoundError("Socio no encontrado."));
      }

      await tx.query(
        `INSERT INTO socio_evento (id, socio_id, platform_admin_id, accion, motivo)
         VALUES ($1, $2, $3, 'REACTIVADO', $4)`,
        [input.eventId, input.socioId, input.platformAdminId, input.motivo],
      );

      const socio = await querySocioById(tx, input.socioId);
      if (!socio) return err(new NotFoundError("Socio no encontrado."));
      return ok(socio);
    });
  }

  async resetOwnerPasswordAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly newPasswordHash: string;
  }): Promise<Result<{ readonly ownerEmail: string; readonly revokedSessions: number }, NotFoundError>> {
    return this.platformPool.withTransaction(async (tx) => {
      const ownerRes = await tx.query<{ id: string; email: string }>(
        `UPDATE usuario
         SET password_hash = $2, must_change_password = true
         WHERE socio_id = $1 AND role = 'SOCIO_OWNER' AND deleted_at IS NULL
         RETURNING id, email`,
        [input.socioId, input.newPasswordHash],
      );
      const owner = ownerRes.rows[0];
      if (!owner) {
        return err(new NotFoundError("No se encontró el usuario dueño activo para este socio."));
      }

      const deletedSessions = await tx.query(
        "DELETE FROM sesion WHERE socio_id = $1 AND usuario_id = $2",
        [input.socioId, owner.id],
      );

      await tx.query(
        `INSERT INTO socio_evento (id, socio_id, platform_admin_id, accion, motivo)
         VALUES ($1, $2, $3, 'PASSWORD_RESET', 'Restablecimiento de contraseña temporal del dueño')`,
        [input.eventId, input.socioId, input.platformAdminId],
      );

      return ok({ ownerEmail: owner.email, revokedSessions: deletedSessions.rowCount });
    });
  }
}
