import {
  ConflictError,
  InsufficientStockError,
  NotFoundError,
  asAreaId,
  err,
  ok,
  type AreaId,
  type CurrencyCode,
  type DomainError,
  type ISocioUnitOfWork,
  type Result,
  type TenantId,
  type UserId,
} from "../../../shared-kernel";
import {
  KardexCostService,
  type CategoryRecord,
  type GenericAreaSummary,
  type IGenericBusinessRepository,
} from "../domain/generic-business.domain";

interface CatRow {
  readonly id: string;
  readonly area_id: string;
  readonly tipo: "INGRESO" | "GASTO";
  readonly nombre: string;
  readonly activa: boolean;
}

export class PgGenericBusinessRepository implements IGenericBusinessRepository {
  constructor(private readonly uow: ISocioUnitOfWork) {}

  async createCategory(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly tipo: "INGRESO" | "GASTO";
    readonly nombre: string;
  }): Promise<Result<CategoryRecord, DomainError>> {
    try {
      const cat = await this.uow.run(input.socioId, async (tx) => {
        const { rows } = await tx.query<CatRow>(
          `INSERT INTO categoria (id, socio_id, area_id, tipo, nombre, activa)
           VALUES ($1,$2,$3,$4,$5,true)
           RETURNING id, area_id, tipo, nombre, activa`,
          [input.id, input.socioId, input.areaId, input.tipo, input.nombre],
        );
        const r = rows[0]!;
        const aid = asAreaId(r.area_id);
        if (!aid.ok) throw new Error("area_id inválido");
        return { id: r.id, areaId: aid.value, tipo: r.tipo, nombre: r.nombre, activa: r.activa };
      });
      return ok(cat);
    } catch (error) {
      if ((error as { code?: string })?.code === "23505") {
        return err(new ConflictError(`La categoría "${input.nombre}" ya existe en esta área.`));
      }
      throw error;
    }
  }

  async listCategories(socioId: TenantId, areaId: AreaId): Promise<readonly CategoryRecord[]> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<CatRow>(
        "SELECT id, area_id, tipo, nombre, activa FROM categoria WHERE area_id = $1 ORDER BY tipo, nombre",
        [areaId],
      );
      return rows.map((r) => {
        const aid = asAreaId(r.area_id);
        if (!aid.ok) throw new Error("area_id inválido");
        return { id: r.id, areaId: aid.value, tipo: r.tipo, nombre: r.nombre, activa: r.activa };
      });
    });
  }

  async recordMovement(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "INGRESO" | "GASTO";
    readonly categoriaId: string;
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly monedaOriginal: CurrencyCode;
    readonly montoOriginalCents: bigint;
    readonly tipoCambio: number;
    readonly comprobanteUrl?: string | null;
    readonly usuarioId: UserId;
  }): Promise<{ readonly movementId: string }> {
    await this.uow.run(input.socioId, async (tx) => {
      await tx.query(
        `INSERT INTO mov_financiero (
           id, socio_id, area_id, fecha, tipo, categoria_id, detalle,
           monto_pen, moneda_original, monto_original, tipo_cambio, comprobante_url, usuario_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          input.id,
          input.socioId,
          input.areaId,
          input.fecha,
          input.tipo,
          input.categoriaId,
          input.detalle,
          input.montoPen.toString(),
          input.monedaOriginal,
          input.montoOriginalCents.toString(),
          input.tipoCambio,
          input.comprobanteUrl ?? null,
          input.usuarioId,
        ],
      );
    });
    return { movementId: input.id };
  }

  async recordKardexAtomically(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productoId: string;
    readonly fecha: string;
    readonly tipo: "ENTRADA" | "SALIDA";
    readonly cantidad: number;
    readonly costoUnitarioPen: bigint;
    readonly detalle: string;
    readonly linkedCategoryId?: string;
    readonly linkedMovementId?: string;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly newStock: number; readonly newAvgCostPen: bigint; readonly kardexId: string }, DomainError>> {
    return this.uow.run(input.socioId, async (tx) => {
      const pRes = await tx.query<{ codigo: string; stock: number; costo_promedio_pen: string }>(
        "SELECT codigo, stock, costo_promedio_pen::text FROM producto WHERE id=$1 AND area_id=$2 FOR UPDATE",
        [input.productoId, input.areaId],
      );
      const prod = pRes.rows[0];
      if (!prod) return err(new NotFoundError("Producto no encontrado."));

      const currentStock = Number(prod.stock);
      const currentAvg = BigInt(prod.costo_promedio_pen);

      let newStock: number;
      let newAvgCostPen: bigint;

      if (input.tipo === "ENTRADA") {
        const cpp = KardexCostService.computeWeightedAverageCost({
          currentStock,
          currentAvgCostPen: currentAvg,
          incomingQty: input.cantidad,
          incomingUnitCostPen: input.costoUnitarioPen,
        });
        if (!cpp.ok) return cpp;
        newStock = cpp.value.newStock;
        newAvgCostPen = cpp.value.newAvgCostPen;
      } else {
        if (currentStock < input.cantidad) {
          return err(new InsufficientStockError(prod.codigo, currentStock, input.cantidad));
        }
        newStock = currentStock - input.cantidad;
        newAvgCostPen = currentAvg;
      }

      let movId: string | null = null;
      const totalValuePen = BigInt(input.cantidad) * input.costoUnitarioPen;
      if (input.linkedCategoryId && input.linkedMovementId && totalValuePen > 0n) {
        movId = input.linkedMovementId;
        const movTipo = input.tipo === "ENTRADA" ? "GASTO" : "INGRESO";
        await tx.query(
          `INSERT INTO mov_financiero (
             id, socio_id, area_id, fecha, tipo, categoria_id, detalle,
             monto_pen, moneda_original, monto_original, tipo_cambio, usuario_id
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PEN',$8,1,$9)`,
          [
            movId,
            input.socioId,
            input.areaId,
            input.fecha,
            movTipo,
            input.linkedCategoryId,
            input.detalle || `Kárdex ${input.tipo} ${prod.codigo}`,
            totalValuePen.toString(),
            input.usuarioId,
          ],
        );
      }

      await tx.query(
        "UPDATE producto SET stock = $2, costo_promedio_pen = $3 WHERE id = $1",
        [input.productoId, newStock, newAvgCostPen.toString()],
      );

      await tx.query(
        `INSERT INTO kardex (
           id, socio_id, area_id, producto_id, fecha, tipo, cantidad,
           costo_unitario_pen, costo_promedio_resultante_pen, mov_financiero_id, detalle, usuario_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          input.id,
          input.socioId,
          input.areaId,
          input.productoId,
          input.fecha,
          input.tipo,
          input.cantidad,
          input.costoUnitarioPen.toString(),
          newAvgCostPen.toString(),
          movId,
          input.detalle,
          input.usuarioId,
        ],
      );

      return ok({ newStock, newAvgCostPen, kardexId: input.id });
    });
  }

  async getAreaSummary(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly from: string;
    readonly to: string;
  }): Promise<GenericAreaSummary> {
    return this.uow.run(input.socioId, async (tx) => {
      const mov = await tx.query<{ ing: string; gas: string }>(
        `SELECT COALESCE(SUM(monto_pen) FILTER (WHERE tipo='INGRESO'),0)::text AS ing,
                COALESCE(SUM(monto_pen) FILTER (WHERE tipo='GASTO'),0)::text AS gas
         FROM mov_financiero WHERE area_id=$1 AND fecha BETWEEN $2 AND $3`,
        [input.areaId, input.from, input.to],
      );
      const inv = await tx.query<{ val: string }>(
        "SELECT COALESCE(SUM(stock * costo_promedio_pen),0)::text AS val FROM producto WHERE area_id=$1 AND activo=true",
        [input.areaId],
      );
      const totalIngresosPen = BigInt(mov.rows[0]?.ing ?? "0");
      const totalGastosPen = BigInt(mov.rows[0]?.gas ?? "0");
      return {
        from: input.from,
        to: input.to,
        totalIngresosPen,
        totalGastosPen,
        gananciaNetaPen: totalIngresosPen - totalGastosPen,
        valorInventarioPen: BigInt(inv.rows[0]?.val ?? "0"),
      };
    });
  }
}
