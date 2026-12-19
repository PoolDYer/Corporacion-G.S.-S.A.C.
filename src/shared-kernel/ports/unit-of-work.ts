import type { AreaId, TenantId, UserId } from "../value-objects/identifiers";

export interface SocioExecutionContext {
  readonly socioId: TenantId;
  readonly userId: UserId;
  readonly role: "SOCIO_OWNER" | "SOCIO_COLLABORATOR";
}

export interface QueryResultRow {
  readonly [column: string]: unknown;
}

export interface ITransactionContext {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ readonly rows: readonly T[]; readonly rowCount: number }>;
}

export interface SocioUnitOfWorkOptions {
  readonly areaLockId?: AreaId;
}

export interface ISocioUnitOfWork {
  run<T>(
    socioId: TenantId,
    work: (tx: ITransactionContext) => Promise<T>,
    options?: SocioUnitOfWorkOptions,
  ): Promise<T>;
}
