import type { AreaId, ISocioUnitOfWork, TenantId } from "../../../shared-kernel";
import {
  BudgetThresholdService,
  type BudgetStatusItem,
  type IBudgetsAnalyticsRepository,
} from "../domain/budgets-analytics.domain";

export class PgBudgetsAnalyticsRepository implements IBudgetsAnalyticsRepository {
  constructor(private readonly uow: ISocioUnitOfWork) {}

  async upsertBudget(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly categoriaId: string;
    readonly periodo: string;
    readonly montoPen: bigint;
  }): Promise<{ readonly presupuestoId: string }> {
    const id = await this.uow.run(input.socioId, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO presupuesto (id, socio_id, area_id, categoria_id, periodo, monto_pen)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (area_id, categoria_id, periodo)
         DO UPDATE SET monto_pen = EXCLUDED.monto_pen
         RETURNING id`,
        [input.id, input.socioId, input.areaId, input.categoriaId, input.periodo, input.montoPen.toString()],
      );
      return rows[0]!.id;
    });
    return { presupuestoId: id };
  }

  async evaluateAndRecordAlerts(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly periodo: string;
    readonly nextUuid: () => string;
  }): Promise<readonly BudgetStatusItem[]> {
    interface Row {
      readonly id: string;
      readonly categoria_id: string;
      readonly categoria_nombre: string;
      readonly monto_pen: string;
      readonly gastado_comun: string;
      readonly gastado_propio: string;
    }
    const from = `${input.periodo}-01`;
    const [y, m] = input.periodo.split("-").map(Number);
    const lastDay = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
    const to = `${input.periodo}-${String(lastDay).padStart(2, "0")}`;

    return this.uow.run(input.socioId, async (tx) => {
      const { rows } = await tx.query<Row>(
        `SELECT p.id, p.categoria_id, c.nombre AS categoria_nombre, p.monto_pen::text,
                COALESCE((SELECT SUM(g.monto_pen) FROM gasto g WHERE g.area_id = p.area_id AND g.categoria_id = p.categoria_id AND g.fecha BETWEEN $2 AND $3), 0)::text AS gastado_comun,
                COALESCE((SELECT SUM(mf.monto_pen) FROM mov_financiero mf WHERE mf.area_id = p.area_id AND mf.categoria_id = p.categoria_id AND mf.tipo = 'GASTO' AND mf.fecha BETWEEN $2 AND $3), 0)::text AS gastado_propio
         FROM presupuesto p
         JOIN categoria c ON c.id = p.categoria_id
         WHERE p.area_id = $1 AND p.periodo = $4`,
        [input.areaId, from, to, input.periodo],
      );

      const items: BudgetStatusItem[] = [];
      for (const r of rows) {
        const presupuestadoPen = BigInt(r.monto_pen);
        const ejecutadoPen = BigInt(r.gastado_comun) + BigInt(r.gastado_propio);
        const evalRes = BudgetThresholdService.evaluate(presupuestadoPen, ejecutadoPen);

        if (evalRes.nivel === "WARNING_80" || evalRes.nivel === "EXCEEDED_100") {
          await tx.query(
            `INSERT INTO presupuesto_alerta (id, socio_id, area_id, presupuesto_id, nivel, porcentaje_alcanzado)
             VALUES ($1,$2,$3,$4,'WARNING_80',$5)
             ON CONFLICT (presupuesto_id, nivel) DO NOTHING`,
            [input.nextUuid(), input.socioId, input.areaId, r.id, evalRes.porcentaje],
          );
          await tx.query("UPDATE presupuesto SET alerta_80_enviada = true WHERE id = $1", [r.id]);
        }
        if (evalRes.nivel === "EXCEEDED_100") {
          await tx.query(
            `INSERT INTO presupuesto_alerta (id, socio_id, area_id, presupuesto_id, nivel, porcentaje_alcanzado)
             VALUES ($1,$2,$3,$4,'EXCEEDED_100',$5)
             ON CONFLICT (presupuesto_id, nivel) DO NOTHING`,
            [input.nextUuid(), input.socioId, input.areaId, r.id, evalRes.porcentaje],
          );
          await tx.query("UPDATE presupuesto SET alerta_100_enviada = true WHERE id = $1", [r.id]);
        }

        items.push({
          presupuestoId: r.id,
          categoriaId: r.categoria_id,
          categoriaNombre: r.categoria_nombre,
          periodo: input.periodo,
          presupuestadoPen,
          ejecutadoPen,
          porcentaje: evalRes.porcentaje,
          nivel: evalRes.nivel,
        });
      }
      return items;
    });
  }

  async getConsolidatedTotals(input: {
    readonly socioId: TenantId;
    readonly from: string;
    readonly to: string;
  }) {
    return this.uow.run(input.socioId, async (tx) => {
      const areas = await tx.query<{ id: string; tipo: "COMUN" | "PROPIO"; nombre_visible: string }>(
        "SELECT id, tipo, nombre_visible FROM area",
      );
      const comun = areas.rows.find((a) => a.tipo === "COMUN");
      const propio = areas.rows.find((a) => a.tipo === "PROPIO");

      let comunIngresosPen = 0n;
      let comunGastosPen = 0n;
      let comunGananciaPen: bigint | null = 0n;
      let comunPendienteCostos = false;

      if (comun) {
        const v = await tx.query<{ s: string }>(
          "SELECT COALESCE(SUM(total_pen),0)::text AS s FROM venta WHERE area_id=$1 AND fecha BETWEEN $2 AND $3",
          [comun.id, input.from, input.to],
        );
        const g = await tx.query<{ s: string }>(
          "SELECT COALESCE(SUM(monto_pen),0)::text AS s FROM gasto WHERE area_id=$1 AND fecha BETWEEN $2 AND $3",
          [comun.id, input.from, input.to],
        );
        const c = await tx.query<{ cost: string; missing: string }>(
          `SELECT COALESCE(SUM(vi.cantidad * vi.precio_compra_historico_pen),0)::text AS cost,
                  COUNT(*) FILTER (WHERE vi.precio_compra_historico_pen IS NULL)::text AS missing
           FROM venta_item vi JOIN venta v ON v.id = vi.venta_id
           WHERE v.area_id=$1 AND v.fecha BETWEEN $2 AND $3`,
          [comun.id, input.from, input.to],
        );
        const l = await tx.query<{ cost: string; missing: string }>(
          `SELECT COALESCE(SUM(vp.cantidad * vp.precio_compra_historico_pen),0)::text AS cost,
                  COUNT(*) FILTER (WHERE vp.precio_compra_historico_pen IS NULL)::text AS missing
           FROM venta_perdida vp JOIN venta v ON v.id = vp.venta_id
           WHERE v.area_id=$1 AND v.fecha BETWEEN $2 AND $3`,
          [comun.id, input.from, input.to],
        );
        comunIngresosPen = BigInt(v.rows[0]?.s ?? "0");
        comunGastosPen = BigInt(g.rows[0]?.s ?? "0");
        const missing = Number(c.rows[0]?.missing ?? "0") + Number(l.rows[0]?.missing ?? "0");
        if (missing > 0) {
          comunPendienteCostos = true;
          comunGananciaPen = null;
        } else {
          comunGananciaPen =
            comunIngresosPen -
            BigInt(c.rows[0]?.cost ?? "0") -
            comunGastosPen -
            BigInt(l.rows[0]?.cost ?? "0");
        }
      }

      let propioIngresosPen = 0n;
      let propioGastosPen = 0n;
      let propioInventarioPen = 0n;
      if (propio) {
        const mf = await tx.query<{ ing: string; gas: string }>(
          `SELECT COALESCE(SUM(monto_pen) FILTER (WHERE tipo='INGRESO'),0)::text AS ing,
                  COALESCE(SUM(monto_pen) FILTER (WHERE tipo='GASTO'),0)::text AS gas
           FROM mov_financiero WHERE area_id=$1 AND fecha BETWEEN $2 AND $3`,
          [propio.id, input.from, input.to],
        );
        const inv = await tx.query<{ val: string }>(
          "SELECT COALESCE(SUM(stock * costo_promedio_pen),0)::text AS val FROM producto WHERE area_id=$1 AND activo=true",
          [propio.id],
        );
        propioIngresosPen = BigInt(mf.rows[0]?.ing ?? "0");
        propioGastosPen = BigInt(mf.rows[0]?.gas ?? "0");
        propioInventarioPen = BigInt(inv.rows[0]?.val ?? "0");
      }

      return {
        comunNombre: comun?.nombre_visible ?? "Negocio Común",
        comunIngresosPen,
        comunGastosPen,
        comunGananciaPen,
        comunPendienteCostos,
        propioNombre: propio?.nombre_visible ?? "Negocio Propio",
        propioIngresosPen,
        propioGastosPen,
        propioGananciaPen: propioIngresosPen - propioGastosPen,
        propioInventarioPen,
      };
    });
  }
}
