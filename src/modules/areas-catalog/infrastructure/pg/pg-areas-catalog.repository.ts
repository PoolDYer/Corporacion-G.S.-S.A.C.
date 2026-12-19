import {
  ConflictError,
  NotFoundError,
  asAreaId,
  asTenantId,
  asUserId,
  err,
  ok,
  type AreaId,
  type ISocioUnitOfWork,
  type Result,
  type TenantId,
  type UserId,
} from "../../../../shared-kernel";
import type {
  AreaRecord,
  ProductRecord,
  StockAdjustmentRecord,
  StockAlertRecord,
} from "../../domain/entities/catalog";
import type { IAreasCatalogRepository } from "../../domain/ports/areas-catalog.ports";

interface AreaRow {
  readonly id: string;
  readonly socio_id: string;
  readonly tipo: "COMUN" | "PROPIO";
  readonly motor: "COMERCIALIZADORA" | "GENERICO";
  readonly nombre_visible: string;
  readonly rubro: string;
  readonly proveedor_defecto: string;
  readonly interes_credito_bps: number;
  readonly moneda_base: "PEN" | "USD";
}

interface ProductRow {
  readonly id: string;
  readonly socio_id: string;
  readonly area_id: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly unidad_medida: string;
  readonly stock: number;
  readonly precio_venta_pen: string | number;
  readonly precio_compra_pen: string | number | null;
  readonly costo_promedio_pen: string | number;
  readonly stock_minimo: number;
  readonly activo: boolean;
}

function mapArea(r: AreaRow): AreaRecord {
  const aid = asAreaId(r.id);
  const tid = asTenantId(r.socio_id);
  if (!aid.ok || !tid.ok) throw new Error("UUID inválido en tabla area.");
  return {
    id: aid.value,
    socioId: tid.value,
    tipo: r.tipo,
    motor: r.motor,
    nombreVisible: r.nombre_visible,
    rubro: r.rubro,
    proveedorDefecto: r.proveedor_defecto,
    interesCreditoBps: r.interes_credito_bps,
    monedaBase: r.moneda_base,
  };
}

function mapProduct(r: ProductRow): ProductRecord {
  const aid = asAreaId(r.area_id);
  const tid = asTenantId(r.socio_id);
  if (!aid.ok || !tid.ok) throw new Error("UUID inválido en tabla producto.");
  return {
    id: r.id,
    socioId: tid.value,
    areaId: aid.value,
    codigo: r.codigo,
    nombre: r.nombre,
    unidadMedida: r.unidad_medida,
    stock: Number(r.stock),
    precioVentaPen: BigInt(r.precio_venta_pen),
    precioCompraPen: r.precio_compra_pen === null ? null : BigInt(r.precio_compra_pen),
    costoPromedioPen: BigInt(r.costo_promedio_pen),
    stockMinimo: Number(r.stock_minimo),
    activo: r.activo,
  };
}

export class PgAreasCatalogRepository implements IAreasCatalogRepository {
  constructor(private readonly uow: ISocioUnitOfWork) {}

  async listAreas(socioId: TenantId): Promise<readonly AreaRecord[]> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<AreaRow>(
        `SELECT id, socio_id, tipo, motor, nombre_visible, rubro, proveedor_defecto, interes_credito_bps, moneda_base
         FROM area ORDER BY tipo ASC`,
      );
      return rows.map(mapArea);
    });
  }

  async updateAreaConfig(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly nombreVisible?: string;
    readonly rubro?: string;
    readonly proveedorDefecto?: string;
    readonly interesCreditoBps?: number;
  }): Promise<Result<AreaRecord, NotFoundError>> {
    return this.uow.run(input.socioId, async (tx) => {
      const { rows } = await tx.query<AreaRow>(
        `UPDATE area
         SET nombre_visible = COALESCE($2, nombre_visible),
             rubro = COALESCE($3, rubro),
             proveedor_defecto = COALESCE($4, proveedor_defecto),
             interes_credito_bps = COALESCE($5, interes_credito_bps)
         WHERE id = $1
         RETURNING id, socio_id, tipo, motor, nombre_visible, rubro, proveedor_defecto, interes_credito_bps, moneda_base`,
        [
          input.areaId,
          input.nombreVisible ?? null,
          input.rubro ?? null,
          input.proveedorDefecto ?? null,
          input.interesCreditoBps ?? null,
        ],
      );
      return rows[0] ? ok(mapArea(rows[0])) : err(new NotFoundError("Área no encontrada."));
    });
  }

  async listProducts(socioId: TenantId, areaId: AreaId): Promise<readonly ProductRecord[]> {
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<ProductRow>(
        `SELECT id, socio_id, area_id, codigo, nombre, unidad_medida, stock, precio_venta_pen,
                precio_compra_pen, costo_promedio_pen, stock_minimo, activo
         FROM producto WHERE area_id = $1 ORDER BY codigo ASC`,
        [areaId],
      );
      return rows.map(mapProduct);
    });
  }

  async createProduct(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly codigo: string;
    readonly nombre: string;
    readonly unidadMedida: string;
    readonly stockInicial: number;
    readonly precioVentaPen: bigint;
    readonly precioCompraPen: bigint | null;
    readonly stockMinimo: number;
  }): Promise<Result<ProductRecord, ConflictError>> {
    try {
      const created = await this.uow.run(input.socioId, async (tx) => {
        const { rows } = await tx.query<ProductRow>(
          `INSERT INTO producto (
             id, socio_id, area_id, codigo, nombre, unidad_medida, stock,
             precio_venta_pen, precio_compra_pen, costo_promedio_pen, stock_minimo, activo
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::bigint, $9::bigint, COALESCE($9::bigint, 0::bigint), $10, true)
           RETURNING id, socio_id, area_id, codigo, nombre, unidad_medida, stock,
                     precio_venta_pen, precio_compra_pen, costo_promedio_pen, stock_minimo, activo`,
          [
            input.id,
            input.socioId,
            input.areaId,
            input.codigo,
            input.nombre,
            input.unidadMedida,
            input.stockInicial,
            input.precioVentaPen.toString(),
            input.precioCompraPen === null ? null : input.precioCompraPen.toString(),
            input.stockMinimo,
          ],
        );
        return mapProduct(rows[0]!);
      });
      return ok(created);
    } catch (error) {
      if ((error as { code?: string })?.code === "23505") {
        return err(new ConflictError(`Ya existe un producto con el código "${input.codigo}" en esta área.`));
      }
      throw error;
    }
  }

  async updateProductPricesAndMeta(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productId: string;
    readonly nombre: string;
    readonly unidadMedida: string;
    readonly precioVentaPen: bigint;
    readonly precioCompraPen: bigint | null;
    readonly stockMinimo: number;
    readonly activo: boolean;
  }): Promise<Result<ProductRecord, NotFoundError>> {
    return this.uow.run(input.socioId, async (tx) => {
      // RN-007 / RN-008: editar precios NUNCA altera stock
      const { rows } = await tx.query<ProductRow>(
        `UPDATE producto
         SET nombre = $3,
             unidad_medida = $4,
             precio_venta_pen = $5,
             precio_compra_pen = $6,
             stock_minimo = $7,
             activo = $8
         WHERE id = $1 AND area_id = $2
         RETURNING id, socio_id, area_id, codigo, nombre, unidad_medida, stock,
                   precio_venta_pen, precio_compra_pen, costo_promedio_pen, stock_minimo, activo`,
        [
          input.productId,
          input.areaId,
          input.nombre,
          input.unidadMedida,
          input.precioVentaPen.toString(),
          input.precioCompraPen === null ? null : input.precioCompraPen.toString(),
          input.stockMinimo,
          input.activo,
        ],
      );
      return rows[0] ? ok(mapProduct(rows[0])) : err(new NotFoundError("Producto no encontrado."));
    });
  }

  async adjustStockOptimistic(input: {
    readonly adjustmentId: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly productId: string;
    readonly expectedStock: number;
    readonly newStock: number;
    readonly motivo: string;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly product: ProductRecord; readonly adjustment: StockAdjustmentRecord }, ConflictError | NotFoundError>> {
    return this.uow.run(input.socioId, async (tx) => {
      const existing = await tx.query<ProductRow>(
        `SELECT id, socio_id, area_id, codigo, nombre, unidad_medida, stock,
                precio_venta_pen, precio_compra_pen, costo_promedio_pen, stock_minimo, activo
         FROM producto WHERE id = $1 AND area_id = $2 FOR UPDATE`,
        [input.productId, input.areaId],
      );
      const current = existing.rows[0];
      if (!current) return err(new NotFoundError("Producto no encontrado."));
      if (Number(current.stock) !== input.expectedStock) {
        return err(
          new ConflictError(
            `El stock cambió mientras editabas (esperado: ${input.expectedStock}, actual: ${current.stock}). Recarga antes de aplicar.`,
          ),
        );
      }

      const updated = await tx.query<ProductRow>(
        `UPDATE producto SET stock = $3 WHERE id = $1 AND area_id = $2
         RETURNING id, socio_id, area_id, codigo, nombre, unidad_medida, stock,
                   precio_venta_pen, precio_compra_pen, costo_promedio_pen, stock_minimo, activo`,
        [input.productId, input.areaId, input.newStock],
      );

      const adj = await tx.query<{ created_at: string | Date }>(
        `INSERT INTO stock_ajuste (id, socio_id, area_id, producto_id, codigo, nombre, stock_anterior, stock_nuevo, motivo, usuario_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING created_at`,
        [
          input.adjustmentId,
          input.socioId,
          input.areaId,
          input.productId,
          current.codigo,
          current.nombre,
          input.expectedStock,
          input.newStock,
          input.motivo,
          input.usuarioId,
        ],
      );
      const createdAt = adj.rows[0]?.created_at;
      return ok({
        product: mapProduct(updated.rows[0]!),
        adjustment: {
          id: input.adjustmentId,
          productoId: input.productId,
          codigo: current.codigo,
          nombre: current.nombre,
          stockAnterior: input.expectedStock,
          stockNuevo: input.newStock,
          motivo: input.motivo,
          usuarioId: input.usuarioId,
          createdAt: createdAt instanceof Date ? createdAt.toISOString() : String(createdAt ?? ""),
        },
      });
    });
  }

  async syncStockAlert(
    socioId: TenantId,
    areaId: AreaId,
    productId: string,
    alertId: string,
  ): Promise<void> {
    await this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<{
        codigo: string;
        nombre: string;
        stock: number;
        stock_minimo: number;
        activo: boolean;
      }>("SELECT codigo, nombre, stock, stock_minimo, activo FROM producto WHERE id = $1 AND area_id = $2", [
        productId,
        areaId,
      ]);
      const p = rows[0];
      if (!p) return;

      if (p.activo && Number(p.stock) <= Number(p.stock_minimo)) {
        await tx.query(
          `INSERT INTO stock_alerta (id, socio_id, area_id, producto_id, codigo, nombre, stock, stock_minimo)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (producto_id) WHERE resolved_at IS NULL
           DO UPDATE SET stock = EXCLUDED.stock, stock_minimo = EXCLUDED.stock_minimo`,
          [alertId, socioId, areaId, productId, p.codigo, p.nombre, p.stock, p.stock_minimo],
        );
      } else {
        await tx.query(
          "UPDATE stock_alerta SET resolved_at = now() WHERE producto_id = $1 AND resolved_at IS NULL",
          [productId],
        );
      }
    });
  }

  async listActiveAlerts(socioId: TenantId, areaId: AreaId): Promise<readonly StockAlertRecord[]> {
    interface AlertRow {
      readonly id: string;
      readonly producto_id: string;
      readonly codigo: string;
      readonly nombre: string;
      readonly stock: number;
      readonly stock_minimo: number;
      readonly resolved_at: string | Date | null;
    }
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<AlertRow>(
        `SELECT id, producto_id, codigo, nombre, stock, stock_minimo, resolved_at
         FROM stock_alerta WHERE area_id = $1 AND resolved_at IS NULL ORDER BY created_at DESC`,
        [areaId],
      );
      return rows.map((r) => ({
        id: r.id,
        productoId: r.producto_id,
        codigo: r.codigo,
        nombre: r.nombre,
        stock: Number(r.stock),
        stockMinimo: Number(r.stock_minimo),
        resolvedAt: null,
      }));
    });
  }

  async listStockAdjustments(
    socioId: TenantId,
    areaId: AreaId,
  ): Promise<readonly StockAdjustmentRecord[]> {
    interface AdjRow {
      readonly id: string;
      readonly producto_id: string;
      readonly codigo: string;
      readonly nombre: string;
      readonly stock_anterior: number;
      readonly stock_nuevo: number;
      readonly motivo: string;
      readonly usuario_id: string;
      readonly created_at: string | Date;
    }
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<AdjRow>(
        `SELECT id, producto_id, codigo, nombre, stock_anterior, stock_nuevo, motivo, usuario_id, created_at
         FROM stock_ajuste WHERE area_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [areaId],
      );
      return rows.map((r) => {
        const uid = asUserId(r.usuario_id);
        if (!uid.ok) throw new Error("usuario_id inválido en stock_ajuste");
        return {
          id: r.id,
          productoId: r.producto_id,
          codigo: r.codigo,
          nombre: r.nombre,
          stockAnterior: Number(r.stock_anterior),
          stockNuevo: Number(r.stock_nuevo),
          motivo: r.motivo,
          usuarioId: uid.value,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        };
      });
    });
  }
}
