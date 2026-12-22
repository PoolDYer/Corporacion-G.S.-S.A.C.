import { NextResponse } from "next/server";
import { z } from "zod";
import { createCommerceServices } from "../../../../composition/commerce-common.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { MoneyCents, asAreaId } from "../../../../shared-kernel";

const paymentSchema = z.object({
  areaId: z.string().uuid(),
  entradaId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monto: z.number().positive(),
  detalle: z.string().max(240).optional(),
});

export async function GET(request: Request) {
  const guard = await requireSocioRequest({ areaTipo: "COMUN", modulo: "financing", action: "read" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const aid = asAreaId(searchParams.get("areaId") ?? "");
  if (!aid.ok) return mapDomainError(aid.error);

  const services = createCommerceServices();
  const items = await services.commerce.listFinancing(guard.tenant.socioId, aid.value);
  return NextResponse.json({
    items: items.map((i) => ({
      ...i,
      deudaInicialPen: i.deudaInicialPen.toString(),
      pagadoTotalPen: i.pagadoTotalPen.toString(),
      saldoPen: i.saldoPen.toString(),
    })),
  });
}

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ areaTipo: "COMUN", modulo: "financing", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = paymentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de abono inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const money = MoneyCents.fromNonNegativeMajor(parsed.data.monto, "PEN");
  if (!money.ok) return mapDomainError(money.error);

  const services = createCommerceServices();
  const res = await services.commerce.recordFinancingPayment({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    entradaId: parsed.data.entradaId,
    fecha: parsed.data.fecha,
    montoPen: money.value.cents,
    detalle: parsed.data.detalle,
    usuarioId: guard.user.id,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json({ saldoRestantePen: res.value.saldoRestantePen.toString() }, { status: 201 });
}
