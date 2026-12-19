import type {
  ISocioUnitOfWork,
  ITransactionContext,
  SocioUnitOfWorkOptions,
  TenantId,
} from "../../shared-kernel";
import type { SqlConnectionPool } from "./types";

/**
 * Unit of Work multi-tenant que garantiza aislamiento RLS en PostgreSQL:
 * abre una transacción y fija `app.socio_id` localmente (SET LOCAL) antes de
 * ejecutar cualquier consulta de negocio, además de aplicar advisory lock por área
 * cuando la operación requiere serialización de caja.
 */
export class PostgresSocioUnitOfWork implements ISocioUnitOfWork {
  constructor(private readonly appPool: SqlConnectionPool) {}

  async run<T>(
    socioId: TenantId,
    work: (tx: ITransactionContext) => Promise<T>,
    options?: SocioUnitOfWorkOptions,
  ): Promise<T> {
    return this.appPool.withTransaction(async (tx) => {
      await tx.query("SELECT set_config('app.socio_id', $1, true)", [socioId]);
      if (options?.areaLockId) {
        await tx.query("SELECT pg_advisory_xact_lock(hashtext($1))", [options.areaLockId]);
      }
      return work(tx);
    });
  }
}
