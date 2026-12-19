import crypto from "node:crypto";
import {
  CashLimitExceededError,
  ConflictError,
  InsufficientStockError,
  InterestBps,
  LimaClock,
  NotFoundError,
  ValidationError,
  err,
  ok,
  type AreaId,
  type CurrencyCode,
  type DomainError,
  type ISocioUnitOfWork,
  type Result,
  type TenantId,
  type UserId,
} from "../../../../shared-kernel";
import type {
  CommercePeriodDashboard,
  FinancingBalanceItem,
  ICommerceRepository,
  RegisterReceiptInput,
  RegisterSaleInput,
} from "../../domain/ports/commerce.ports";
import { CommerceFormulaService } from "../../domain/services/commerce-formulas.service";

interface LockedProductRow {
  readonly id: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly stock: number;
  readonly precio_venta_pen: string | number;
  readonly precio_compra_pen: string | number | null;
}

export class PgCommerceRepository implements ICommerceRepository {
  constructor(private readonly uow: ISocioUnitOfWork) {}

  async registerSaleAtomically(
    input: RegisterSaleInput,
  ): Promise<Result<{ readonly saleId: string; readonly totalPen: bigint; readonly deduplicated: boolean }, DomainError>> {
    return this.uow.run(input.socioId, async (tx) => {
      if (input.idempotencyKey) {
        const dup = await tx.query<{ id: string; total_pen: string }>(
          "SELECT id, total_pen::text FROM venta WHERE area_id = $1 AND idempotency_key = $2",
          [input.areaId, input.idempotencyKey],
        );
        if (dup.rows[0]) {
          return ok({
            saleId: dup.rows[0].id,
            totalPen: BigInt(dup.rows[0].total_pen),
            deduplicated: true,
          });
        }
      }

      // Acumular unidades requeridas por producto (vendidas + perdidas) en orden determinista por id (evita deadlocks)
      const neededByProduct = new Map<string, number>();
      for (const item of input.items) {
        neededByProduct.set(item.productId, (neededByProduct.get(item.productId) ?? 0) + item.quantity);
      }
      for (const loss of input.losses) {
        neededByProduct.set(loss.productId, (neededByProduct.get(loss.productId) ?? 0) + loss.quantity);
      }

      const sortedIds = [...neededByProduct.keys()].sort();
      const productMap = new Map<string, LockedProductRow>();
      for (const pid of sortedIds) {
        const res = await tx.query<LockedProductRow>(
          `SELECT id, codigo, nombre, stock, precio_venta_pen, precio_compra_pen
           FROM producto WHERE id = $1 AND area_id = $2 FOR UPDATE`,
          [pid, input.areaId],
        );
        const prod = res.rows[0];
        if (!prod) return err(new NotFoundError(`Producto ${pid} no encontrado en esta área.`));
        const required = neededByProduct.get(pid) ?? 0;
        if (Number(prod.stock) < required) {
          return err(new InsufficientStockError(prod.codigo, Number(prod.stock), required));
        }
        productMap.set(pid, prod);
      }

      const totalPen = input.efectivoPen + input.digitalPen + input.deudaPen;
      await tx.query(
        `INSERT INTO venta (
           id, socio_id, area_id, idempotency_key, fecha, detalle,
           efectivo_pen, digital_pen, deuda_pen, metodo, referencia, total_pen,
           moneda_original, monto_original, tipo_cambio, usuario_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [
          input.id,
          input.socioId,
          input.areaId,
          input.idempotencyKey ?? null,
          input.fecha,
          input.detalle,
          input.efectivoPen.toString(),
          input.digitalPen.toString(),
          input.deudaPen.toString(),
          input.metodo,
          input.referencia,
          totalPen.toString(),
          input.monedaOriginal,
          input.montoOriginalCents.toString(),
          input.tipoCambio,
          input.usuarioId,
        ],
      );

      for (const item of input.items) {
        const prod = productMap.get(item.productId)!;
        await tx.query(
          `INSERT INTO venta_item (
             id, socio_id, venta_id, producto_id, codigo, nombre, cantidad,
             precio_unitario_pen, precio_compra_historico_pen
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            crypto.randomUUID(),
            input.socioId,
            input.id,
            prod.id,
            prod.codigo,
            prod.nombre,
            item.quantity,
            item.unitPricePen.toString(),
            prod.precio_compra_pen === null ? null : String(prod.precio_compra_pen),
          ],
        );
      }

      for (const loss of input.losses) {
        const prod = productMap.get(loss.productId)!;
        await tx.query(
          `INSERT INTO venta_perdida (
             socio_id, venta_id, producto_id, codigo, nombre, cantidad,
             precio_venta_pen, precio_compra_historico_pen, motivo
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            input.socioId,
            input.id,
            prod.id,
            prod.codigo,
            prod.nombre,
            loss.quantity,
            String(prod.precio_venta_pen),
            prod.precio_compra_pen === null ? null : String(prod.precio_compra_pen),
            loss.motivo,
          ],
        );
      }

      for (const [pid, qty] of neededByProduct.entries()) {
        await tx.query("UPDATE producto SET stock = stock - $2 WHERE id = $1", [pid, qty]);
      }

      await tx.query(
        `INSERT INTO audit_log (id, socio_id, area_id, usuario_id, accion, entidad, entidad_id)
         VALUES ($1,$2,$3,$4,'REGISTER_SALE','venta',$5)`,
        [crypto.randomUUID(), input.socioId, input.areaId, input.usuarioId, input.id],
      );

      return ok({ saleId: input.id, totalPen, deduplicated: false });
    });
  }

  async registerReceiptAtomically(
    input: RegisterReceiptInput,
  ): Promise<
    Result<
      {
        readonly entradaId: string;
        readonly deudaInicialPen: bigint;
        readonly saldoPen: bigint;
        readonly interesBpsAplicado: number;
      },
      DomainError
    >
  > {
    return this.uow.run(input.socioId, async (tx) => {
      const areaRes = await tx.query<{ proveedor_defecto: string; interes_credito_bps: number }>(
        "SELECT proveedor_defecto, interes_credito_bps FROM area WHERE id = $1",
        [input.areaId],
      );
      const area = areaRes.rows[0];
      if (!area) return err(new NotFoundError("Área no encontrada."));

      const proveedor = input.proveedor || area.proveedor_defecto || "CORP. G.S. S.A.";
      const bpsRes = InterestBps.create(Number(area.interes_credito_bps));
      if (!bpsRes.ok) return bpsRes;

      const sortedIds = [...new Set(input.items.map((i) => i.productId))].sort();
      const locked = new Map<string, LockedProductRow>();
      for (const pid of sortedIds) {
        const pRes = await tx.query<LockedProductRow>(
          `SELECT id, codigo, nombre, stock, precio_venta_pen, precio_compra_pen
           FROM producto WHERE id = $1 AND area_id = $2 FOR UPDATE`,
          [pid, input.areaId],
        );
        if (!pRes.rows[0]) return err(new NotFoundError(`Producto ${pid} no encontrado.`));
        if (pRes.rows[0].precio_compra_pen === null) {
          return err(
            new ValidationError(
              `El producto ${pRes.rows[0].codigo} no tiene precio de compra configurado para registrar entrada.`,
            ),
          );
        }
        locked.set(pid, pRes.rows[0]);
      }

      let costoPedidoPen = 0n;
      for (const item of input.items) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
          return err(new ValidationError("La cantidad de entrada debe ser positiva."));
        }
        const p = locked.get(item.productId)!;
        costoPedidoPen += BigInt(item.quantity) * BigInt(p.precio_compra_pen!);
      }

      const financing = CommerceFormulaService.computeReceiptFinancing({
        costoPedidoPen,
        modalidad: input.modalidad,
        interesBps: bpsRes.value,
        pagoInicialPen: input.pagoInicialPen,
      });
      if (!financing.ok) return financing;

      const appliedBps = input.modalidad === "CREDITO" ? bpsRes.value.value : 0;
      await tx.query(
        `INSERT INTO entrada (
           id, socio_id, area_id, fecha, proveedor, costo_pedido_pen, modalidad,
           interes_bps_aplicado, deuda_inicial_pen, pagado_inicial_pen,
           moneda_original, monto_original, tipo_cambio, usuario_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'PEN',$6,1,$11)`,
        [
          input.id,
          input.socioId,
          input.areaId,
          input.fecha,
          proveedor,
          costoPedidoPen.toString(),
          input.modalidad,
          appliedBps,
          financing.value.deudaInicialPen.toString(),
          financing.value.pagadoInicialPen.toString(),
          input.usuarioId,
        ],
      );

      for (const item of input.items) {
        const p = locked.get(item.productId)!;
        await tx.query(
          `INSERT INTO entrada_item (socio_id, entrada_id, producto_id, codigo, nombre, cantidad, costo_unitario_pen)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            input.socioId,
            input.id,
            p.id,
            p.codigo,
            p.nombre,
            item.quantity,
            String(p.precio_compra_pen!),
          ],
        );
        await tx.query("UPDATE producto SET stock = stock + $2 WHERE id = $1", [p.id, item.quantity]);
      }

      await tx.query(
        `INSERT INTO audit_log (id, socio_id, area_id, usuario_id, accion, entidad, entidad_id)
         VALUES ($1,$2,$3,$4,'REGISTER_RECEIPT','entrada',$5)`,
        [crypto.randomUUID(), input.socioId, input.areaId, input.usuarioId, input.id],
      );

      return ok({
        entradaId: input.id,
        deudaInicialPen: financing.value.deudaInicialPen,
        saldoPen: financing.value.saldoPen,
        interesBpsAplicado: appliedBps,
      });
    });
  }

  async recordFinancingPaymentAtomically(input: {
    readonly paymentId: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly entradaId: string;
    readonly fecha: string;
    readonly montoPen: bigint;
    readonly detalle: string;
    readonly usuarioId: UserId;
  }): Promise<Result<{ readonly saldoRestantePen: bigint }, DomainError>> {
    return this.uow.run(input.socioId, async (tx) => {
      const entRes = await tx.query<{
        fecha: string | Date;
        deuda_inicial_pen: string;
        pagado_inicial_pen: string;
        modalidad: string;
      }>(
        `SELECT fecha, deuda_inicial_pen::text, pagado_inicial_pen::text, modalidad
         FROM entrada WHERE id = $1 AND area_id = $2 FOR UPDATE`,
        [input.entradaId, input.areaId],
      );
      const ent = entRes.rows[0];
      if (!ent || ent.modalidad !== "CREDITO") {
        return err(new NotFoundError("Crédito de financiamiento no encontrado."));
      }

      const creditDate =
        ent.fecha instanceof Date ? ent.fecha.toISOString().slice(0, 10) : String(ent.fecha).slice(0, 10);
      if (input.fecha < creditDate) {
        return err(
          new ValidationError(`La fecha del abono (${input.fecha}) no puede ser anterior al crédito (${creditDate}).`),
        );
      }

      const paidRes = await tx.query<{ sum: string }>(
        "SELECT COALESCE(SUM(monto_pen), 0)::text AS sum FROM pago_financiamiento WHERE entrada_id = $1",
        [input.entradaId],
      );
      const deudaInicial = BigInt(ent.deuda_inicial_pen);
      const pagadoPrevio = BigInt(ent.pagado_inicial_pen) + BigInt(paidRes.rows[0]?.sum ?? "0");
      const saldoActual = deudaInicial - pagadoPrevio;

      if (input.montoPen > saldoActual) {
        return err(
          new ValidationError("El abono excede el saldo pendiente del crédito.", {
            saldoActualPen: saldoActual.toString(),
          }),
        );
      }

      await tx.query(
        `INSERT INTO pago_financiamiento (
           id, socio_id, area_id, entrada_id, fecha, monto_pen, detalle,
           moneda_original, monto_original, tipo_cambio, usuario_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,'PEN',$6,1,$8)`,
        [
          input.paymentId,
          input.socioId,
          input.areaId,
          input.entradaId,
          input.fecha,
          input.montoPen.toString(),
          input.detalle,
          input.usuarioId,
        ],
      );

      return ok({ saldoRestantePen: saldoActual - input.montoPen });
    });
  }

  async listFinancingBalances(
    socioId: TenantId,
    areaId: AreaId,
  ): Promise<readonly FinancingBalanceItem[]> {
    interface Row {
      readonly id: string;
      readonly fecha: string | Date;
      readonly proveedor: string;
      readonly deuda_inicial_pen: string;
      readonly pagado_total_pen: string;
    }
    return this.uow.run(socioId, async (tx) => {
      const { rows } = await tx.query<Row>(
        `SELECT e.id, e.fecha, e.proveedor, e.deuda_inicial_pen::text,
                (e.pagado_inicial_pen + COALESCE(SUM(p.monto_pen), 0))::text AS pagado_total_pen
         FROM entrada e
         LEFT JOIN pago_financiamiento p ON p.entrada_id = e.id
         WHERE e.area_id = $1 AND e.modalidad = 'CREDITO'
         GROUP BY e.id
         ORDER BY e.fecha DESC`,
        [areaId],
      );
      return rows.map((r) => {
        const deuda = BigInt(r.deuda_inicial_pen);
        const pagado = BigInt(r.pagado_total_pen);
        return {
          entradaId: r.id,
          fecha: r.fecha instanceof Date ? r.fecha.toISOString().slice(0, 10) : String(r.fecha).slice(0, 10),
          proveedor: r.proveedor,
          deudaInicialPen: deuda,
          pagadoTotalPen: pagado,
          saldoPen: deuda - pagado,
        };
      });
    });
  }

  async recordExpense(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "OPERATING" | "FIXED";
    readonly categoriaId?: string | null;
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly monedaOriginal: CurrencyCode;
    readonly montoOriginalCents: bigint;
    readonly tipoCambio: number;
    readonly usuarioId: UserId;
  }): Promise<{ readonly expenseId: string }> {
    await this.uow.run(input.socioId, async (tx) => {
      await tx.query(
        `INSERT INTO gasto (
           id, socio_id, area_id, fecha, tipo, categoria_id, detalle,
           monto_pen, moneda_original, monto_original, tipo_cambio, usuario_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          input.id,
          input.socioId,
          input.areaId,
          input.fecha,
          input.tipo,
          input.categoriaId ?? null,
          input.detalle,
          input.montoPen.toString(),
          input.monedaOriginal,
          input.montoOriginalCents.toString(),
          input.tipoCambio,
          input.usuarioId,
        ],
      );
    });
    return { expenseId: input.id };
  }

  async recordCashOpening(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly montoPen: bigint;
    readonly usuarioId: UserId;
  }): Promise<Result<void, DomainError>> {
    try {
      await this.uow.run(input.socioId, async (tx) => {
        await tx.query(
          `INSERT INTO apertura_caja (socio_id, area_id, fecha, monto_pen, usuario_id)
           VALUES ($1,$2,$3,$4,$5)`,
          [input.socioId, input.areaId, input.fecha, input.montoPen.toString(), input.usuarioId],
        );
      });
      return ok(undefined);
    } catch (error) {
      if ((error as { code?: string })?.code === "23505") {
        return err(new ConflictError(`Ya existe una apertura de caja registrada para ${input.fecha}.`));
      }
      throw error;
    }
  }

  async recordCashHandoffAtomically(input: {
    readonly id: string;
    readonly treasuryId: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly idempotencyKey?: string;
    readonly fecha: string;
    readonly todayLimaIso: string;
    readonly efectivoPen: bigint;
    readonly yapePen: bigint;
    readonly detalle: string;
    readonly usuarioId: UserId;
  }): Promise<
    Result<
      {
        readonly handoffId: string;
        readonly efectivoDisponibleDespues: bigint;
        readonly yapeDisponibleDespues: bigint;
      },
      DomainError
    >
  > {
    return this.uow.run(
      input.socioId,
      async (tx) => {
        if (input.idempotencyKey) {
          const dup = await tx.query<{
            id: string;
            efectivo_disponible_previo: string;
            efectivo_pen: string;
            yape_disponible_previo: string;
            yape_pen: string;
          }>(
            `SELECT id, efectivo_disponible_previo::text, efectivo_pen::text,
                    yape_disponible_previo::text, yape_pen::text
             FROM entrega_caja WHERE area_id = $1 AND idempotency_key = $2`,
            [input.areaId, input.idempotencyKey],
          );
          if (dup.rows[0]) {
            return ok({
              handoffId: dup.rows[0].id,
              efectivoDisponibleDespues:
                BigInt(dup.rows[0].efectivo_disponible_previo) - BigInt(dup.rows[0].efectivo_pen),
              yapeDisponibleDespues:
                BigInt(dup.rows[0].yape_disponible_previo) - BigInt(dup.rows[0].yape_pen),
            });
          }
        }

        const sumOne = async (sql: string, params: readonly unknown[]) => {
          const r = await tx.query<{ s: string }>(sql, params);
          return BigInt(r.rows[0]?.s ?? "0");
        };

        const [aperturas, cobrosEfectivo, gOp, gFix, deudasMan, depositos, entregasPrev, cobrosYape, yapePrev] =
          await Promise.all([
            sumOne("SELECT COALESCE(SUM(monto_pen),0)::text AS s FROM apertura_caja WHERE area_id=$1 AND fecha<=$2", [input.areaId, input.todayLimaIso]),
            sumOne("SELECT COALESCE(SUM(efectivo_pen),0)::text AS s FROM venta WHERE area_id=$1 AND fecha<=$2", [input.areaId, input.todayLimaIso]),
            sumOne("SELECT COALESCE(SUM(monto_pen),0)::text AS s FROM gasto WHERE area_id=$1 AND tipo='OPERATING' AND fecha<=$2", [input.areaId, input.todayLimaIso]),
            sumOne("SELECT COALESCE(SUM(monto_pen),0)::text AS s FROM gasto WHERE area_id=$1 AND tipo='FIXED' AND fecha<=$2", [input.areaId, input.todayLimaIso]),
            sumOne("SELECT COALESCE(SUM(monto_pen),0)::text AS s FROM tesoreria WHERE area_id=$1 AND tipo='DEBT' AND fecha<=$2", [input.areaId, input.todayLimaIso]),
            sumOne("SELECT COALESCE(SUM(monto_pen),0)::text AS s FROM tesoreria WHERE area_id=$1 AND tipo='DEPOSIT' AND fecha<=$2", [input.areaId, input.todayLimaIso]),
            sumOne("SELECT COALESCE(SUM(monto_pen),0)::text AS s FROM tesoreria WHERE area_id=$1 AND tipo='DELIVERY' AND fecha<=$2", [input.areaId, input.todayLimaIso]),
            sumOne("SELECT COALESCE(SUM(digital_pen),0)::text AS s FROM venta WHERE area_id=$1 AND metodo IN ('YAPE','MIXTO') AND fecha<=$2", [input.areaId, input.todayLimaIso]),
            sumOne("SELECT COALESCE(SUM(yape_pen),0)::text AS s FROM entrega_caja WHERE area_id=$1 AND fecha<=$2", [input.areaId, input.todayLimaIso]),
          ]);

        const limits = CommerceFormulaService.computeHandoffLimits({
          aperturasAcumuladasPen: aperturas,
          cobrosEfectivoAcumuladosPen: cobrosEfectivo,
          gastosOperativosAcumuladosPen: gOp,
          gastosFijosAcumuladosPen: gFix,
          deudasManualesAcumuladasPen: deudasMan,
          depositosAcumuladosPen: depositos,
          entregasFisicasPreviasPen: entregasPrev,
          cobrosYapeHastaHoyPen: cobrosYape,
          yapeEntregadoPrevioPen: yapePrev,
        });

        if (input.efectivoPen > limits.efectivoDisponiblePen) {
          return err(new CashLimitExceededError("EFECTIVO", limits.efectivoDisponiblePen, input.efectivoPen));
        }
        if (input.yapePen > limits.yapeDisponiblePen) {
          return err(new CashLimitExceededError("YAPE", limits.yapeDisponiblePen, input.yapePen));
        }

        let linkedTreasuryId: string | null = null;
        if (input.efectivoPen > 0n) {
          linkedTreasuryId = input.treasuryId;
          await tx.query(
            `INSERT INTO tesoreria (id, socio_id, area_id, fecha, tipo, detalle, monto_pen, usuario_id)
             VALUES ($1,$2,$3,$4,'DELIVERY',$5,$6,$7)`,
            [
              linkedTreasuryId,
              input.socioId,
              input.areaId,
              input.fecha,
              input.detalle,
              input.efectivoPen.toString(),
              input.usuarioId,
            ],
          );
        }

        await tx.query(
          `INSERT INTO entrega_caja (
             id, socio_id, area_id, idempotency_key, fecha, efectivo_pen, yape_pen,
             efectivo_disponible_previo, yape_disponible_previo, tesoreria_id, detalle, usuario_id
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            input.id,
            input.socioId,
            input.areaId,
            input.idempotencyKey ?? null,
            input.fecha,
            input.efectivoPen.toString(),
            input.yapePen.toString(),
            limits.efectivoDisponiblePen.toString(),
            limits.yapeDisponiblePen.toString(),
            linkedTreasuryId,
            input.detalle,
            input.usuarioId,
          ],
        );

        return ok({
          handoffId: input.id,
          efectivoDisponibleDespues: limits.efectivoDisponiblePen - input.efectivoPen,
          yapeDisponibleDespues: limits.yapeDisponiblePen - input.yapePen,
        });
      },
      { areaLockId: input.areaId },
    );
  }

  async recordBankMovement(input: {
    readonly id: string;
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly fecha: string;
    readonly tipo: "INCOME" | "WITHDRAWAL";
    readonly detalle: string;
    readonly montoPen: bigint;
    readonly usuarioId: UserId;
  }): Promise<{ readonly movementId: string }> {
    await this.uow.run(input.socioId, async (tx) => {
      await tx.query(
        `INSERT INTO mov_banco (id, socio_id, area_id, fecha, tipo, detalle, monto_pen, usuario_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          input.id,
          input.socioId,
          input.areaId,
          input.fecha,
          input.tipo,
          input.detalle,
          input.montoPen.toString(),
          input.usuarioId,
        ],
      );
    });
    return { movementId: input.id };
  }

  async getPeriodDashboard(input: {
    readonly socioId: TenantId;
    readonly areaId: AreaId;
    readonly period: "day" | "week" | "month";
    readonly from: string;
    readonly to: string;
  }): Promise<CommercePeriodDashboard> {
    return this.uow.run(input.socioId, async (tx) => {
      const salesAgg = await tx.query<{ total: string; digital: string; deuda: string }>(
        `SELECT COALESCE(SUM(total_pen),0)::text AS total,
                COALESCE(SUM(digital_pen),0)::text AS digital,
                COALESCE(SUM(deuda_pen),0)::text AS deuda
         FROM venta WHERE area_id=$1 AND fecha BETWEEN $2 AND $3`,
        [input.areaId, input.from, input.to],
      );
      const expAgg = await tx.query<{ op: string; fix: string }>(
        `SELECT COALESCE(SUM(monto_pen) FILTER (WHERE tipo='OPERATING'),0)::text AS op,
                COALESCE(SUM(monto_pen) FILTER (WHERE tipo='FIXED'),0)::text AS fix
         FROM gasto WHERE area_id=$1 AND fecha BETWEEN $2 AND $3`,
        [input.areaId, input.from, input.to],
      );
      const treasAgg = await tx.query<{ debt: string; dep: string; deliv: string }>(
        `SELECT COALESCE(SUM(monto_pen) FILTER (WHERE tipo='DEBT'),0)::text AS debt,
                COALESCE(SUM(monto_pen) FILTER (WHERE tipo='DEPOSIT'),0)::text AS dep,
                COALESCE(SUM(monto_pen) FILTER (WHERE tipo='DELIVERY'),0)::text AS deliv
         FROM tesoreria WHERE area_id=$1 AND fecha BETWEEN $2 AND $3`,
        [input.areaId, input.from, input.to],
      );
      const openAgg = await tx.query<{ s: string }>(
        `SELECT COALESCE(SUM(monto_pen),0)::text AS s
         FROM apertura_caja WHERE area_id=$1 AND fecha BETWEEN $2 AND $3`,
        [input.areaId, input.from, input.to],
      );
      const itemsCost = await tx.query<{ cost: string; missing: string }>(
        `SELECT COALESCE(SUM(vi.cantidad * vi.precio_compra_historico_pen),0)::text AS cost,
                COUNT(*) FILTER (WHERE vi.precio_compra_historico_pen IS NULL)::text AS missing
         FROM venta_item vi
         JOIN venta v ON v.id = vi.venta_id
         WHERE v.area_id=$1 AND v.fecha BETWEEN $2 AND $3`,
        [input.areaId, input.from, input.to],
      );
      const lossesCost = await tx.query<{ cost: string; sale_val: string; missing: string }>(
        `SELECT COALESCE(SUM(vp.cantidad * vp.precio_compra_historico_pen),0)::text AS cost,
                COALESCE(SUM(vp.cantidad * vp.precio_venta_pen),0)::text AS sale_val,
                COUNT(*) FILTER (WHERE vp.precio_compra_historico_pen IS NULL)::text AS missing
         FROM venta_perdida vp
         JOIN venta v ON v.id = vp.venta_id
         WHERE v.area_id=$1 AND v.fecha BETWEEN $2 AND $3`,
        [input.areaId, input.from, input.to],
      );

      const bankRows = await tx.query<{ fecha: string | Date; tipo: "INCOME" | "WITHDRAWAL"; monto_pen: string }>(
        `SELECT fecha, tipo, monto_pen::text FROM mov_banco
         WHERE area_id=$1 AND fecha <= $2 ORDER BY fecha ASC`,
        [input.areaId, input.to],
      );

      const weekBuckets = new Map<string, { weekFrom: string; weekTo: string; subtotalIngresosPen: bigint; subtotalRetirosPen: bigint }>();
      for (const b of bankRows.rows) {
        const iso = b.fecha instanceof Date ? b.fecha.toISOString().slice(0, 10) : String(b.fecha).slice(0, 10);
        const w = LimaClock.weekRangeMonToSun(iso);
        const existing = weekBuckets.get(w.from) ?? {
          weekFrom: w.from,
          weekTo: w.to,
          subtotalIngresosPen: 0n,
          subtotalRetirosPen: 0n,
        };
        if (b.tipo === "INCOME") existing.subtotalIngresosPen += BigInt(b.monto_pen);
        else existing.subtotalRetirosPen += BigInt(b.monto_pen);
        weekBuckets.set(w.from, existing);
      }

      const subtotalFacturacionPen = BigInt(salesAgg.rows[0]?.total ?? "0");
      const gastosOperativosPen = BigInt(expAgg.rows[0]?.op ?? "0");
      const gastosFijosPen = BigInt(expAgg.rows[0]?.fix ?? "0");
      const deudasPen =
        BigInt(salesAgg.rows[0]?.deuda ?? "0") + BigInt(treasAgg.rows[0]?.debt ?? "0");

      const cash = CommerceFormulaService.computeCashSummary({
        period: input.period,
        subtotalFacturacionPen,
        pagosDigitalesPen: BigInt(salesAgg.rows[0]?.digital ?? "0"),
        gastosOperativosPen,
        gastosFijosPen,
        deudasPen,
        aperturasPen: BigInt(openAgg.rows[0]?.s ?? "0"),
        depositosPen: BigInt(treasAgg.rows[0]?.dep ?? "0"),
        entregasFisicasPen: BigInt(treasAgg.rows[0]?.deliv ?? "0"),
      });

      const profits = CommerceFormulaService.computeProfits({
        totalVentasPen: subtotalFacturacionPen,
        costoHistoricoVendidoPen: BigInt(itemsCost.rows[0]?.cost ?? "0"),
        gastosOperativosPen,
        gastosFijosPen,
        costoHistoricoPerdidasPen: BigInt(lossesCost.rows[0]?.cost ?? "0"),
        valorVentaPerdidasPen: BigInt(lossesCost.rows[0]?.sale_val ?? "0"),
        missingHistoricalCostCount:
          Number(itemsCost.rows[0]?.missing ?? "0") + Number(lossesCost.rows[0]?.missing ?? "0"),
      });

      const bankWeeks = CommerceFormulaService.computeBankAccumulated(
        [...weekBuckets.values()].sort((a, b) => a.weekFrom.localeCompare(b.weekFrom)),
      );

      return {
        period: input.period,
        from: input.from,
        to: input.to,
        cash,
        profits,
        bankWeeks,
      };
    });
  }
}
