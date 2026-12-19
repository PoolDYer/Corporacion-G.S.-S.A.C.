import type { SqlConnectionPool } from "../../../infrastructure/db/types";
import type {
  ExchangeRateRecord,
  IExchangeRateRepository,
  IExternalExchangeRateProvider,
} from "../domain/currency.domain";

/**
 * Anti-Corruption Layer (ACL) para la API pública del BCRP (series PD04637PD compra y PD04638PD venta).
 * Filtra valores "n.d." en fines de semana/feriados y aplica fallback seguro (RNF-019).
 */
export class BcrpExchangeRateAcl implements IExternalExchangeRateProvider {
  constructor(
    private readonly fetcher: typeof fetch = fetch,
    private readonly baseUrl = "https://estadisticas.bcrp.gob.pe/estadisticas/series/api",
  ) {}

  async fetchDailyRate(isoDate: string): Promise<ExchangeRateRecord | null> {
    try {
      const url = `${this.baseUrl}/PD04637PD-PD04638PD/json/${isoDate}/${isoDate}`;
      const response = await this.fetcher(url, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) return null;
      const body = (await response.json()) as {
        periods?: Array<{ values?: [string, string] }>;
      };
      const period = body.periods?.at(-1);
      if (!period?.values) return null;
      const compra = Number(period.values[0]);
      const venta = Number(period.values[1]);
      if (!Number.isFinite(compra) || !Number.isFinite(venta) || compra <= 0 || venta <= 0) {
        return null;
      }
      return {
        fecha: isoDate,
        compra: Number(compra.toFixed(4)),
        venta: Number(venta.toFixed(4)),
        fuente: "BCRP",
      };
    } catch {
      return null;
    }
  }
}

export class PgExchangeRateRepository implements IExchangeRateRepository {
  constructor(private readonly pool: SqlConnectionPool) {}

  async upsertRate(rate: ExchangeRateRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO tipo_cambio (fecha, compra, venta, fuente)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (fecha) DO UPDATE
       SET compra = EXCLUDED.compra, venta = EXCLUDED.venta, fuente = EXCLUDED.fuente`,
      [rate.fecha, rate.compra, rate.venta, rate.fuente],
    );
  }

  async findLatestOnOrBefore(isoDate: string): Promise<ExchangeRateRecord | null> {
    interface RateRow {
      readonly fecha: string | Date;
      readonly compra: string;
      readonly venta: string;
      readonly fuente: string;
    }
    const { rows } = await this.pool.query<RateRow>(
      `SELECT fecha, compra::text, venta::text, fuente
       FROM tipo_cambio
       WHERE fecha <= $1
       ORDER BY fecha DESC
       LIMIT 1`,
      [isoDate],
    );
    const r = rows[0];
    if (!r) return null;
    return {
      fecha: r.fecha instanceof Date ? r.fecha.toISOString().slice(0, 10) : String(r.fecha).slice(0, 10),
      compra: Number(r.compra),
      venta: Number(r.venta),
      fuente: r.fuente,
    };
  }
}
