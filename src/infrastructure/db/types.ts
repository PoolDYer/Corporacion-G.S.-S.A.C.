import type { ITransactionContext, QueryResultRow } from "../../shared-kernel";

export interface SqlConnectionPool {
  query<T extends QueryResultRow = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ readonly rows: readonly T[]; readonly rowCount: number }>;
  withTransaction<T>(fn: (tx: ITransactionContext) => Promise<T>): Promise<T>;
}
