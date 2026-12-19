import { NextResponse } from "next/server";
import { z } from "zod";
import { createCommerceServices } from "../../../../composition/commerce-common.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { MoneyCents, asAreaId } from "../../../../shared-kernel";

const saleSchema = z.object({
  areaId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(1).max(120).optional(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  detalle: z.string().max(300).optional(),
  metodo: z.enum(["EFECTIVO", "YAPE", "TRANSFERENCIA", "MIXTO", "CREDITO"]),
  referencia: z.string().max(120).optional(),
  efectivo: z.number().min(0),
  digital: z.number().min(0),
  deuda: z.number().min(0),
  items: z.array(
    z.object({
      productId: z.string().uuid(),
      quantity: z.number().int().positive(),
      unitPrice: z.number().min(0),
    }),
  ).min(1),
  losses: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
        motivo: z.string().trim().min(2).max(200),
      }),
    )
    .optional(),
});

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ areaTipo: "COMUN", modulo: "sales", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = saleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de venta inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const ef = MoneyCents.fromNonNegativeMajor(parsed.data.efectivo, "PEN");
  const dig = MoneyCents.fromNonNegativeMajor(parsed.data.digital, "PEN");
  const deu = MoneyCents.fromNonNegativeMajor(parsed.data.deuda, "PEN");
  if (!ef.ok) return mapDomainError(ef.error);
  if (!dig.ok) return mapDomainError(dig.error);
  if (!deu.ok) return mapDomainError(deu.error);

  const items = [];
  for (const item of parsed.data.items) {
    const up = MoneyCents.fromNonNegativeMajor(item.unitPrice, "PEN");
    if (!up.ok) return mapDomainError(up.error);
    items.push({ productId: item.productId, quantity: item.quantity, unitPricePen: up.value.cents });
  }

  const services = createCommerceServices();
  const res = await services.commerce.registerSale({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    idempotencyKey: parsed.data.idempotencyKey,
    fecha: parsed.data.fecha,
    detalle: parsed.data.detalle,
    metodo: parsed.data.metodo,
    referencia: parsed.data.referencia,
    efectivoPen: ef.value.cents,
    digitalPen: dig.value.cents,
    deudaPen: deu.value.cents,
    items,
    losses: parsed.data.losses,
    usuarioId: guard.user.id,
  });

  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(
    {
      saleId: res.value.saleId,
      totalPen: res.value.totalPen.toString(),
      deduplicated: res.value.deduplicated,
    },
    { status: res.value.deduplicated ? 200 : 201 },
  );
}
