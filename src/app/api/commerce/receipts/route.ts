import { NextResponse } from "next/server";
import { z } from "zod";
import { createCommerceServices } from "../../../../composition/commerce-common.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { MoneyCents, asAreaId } from "../../../../shared-kernel";

const receiptSchema = z.object({
  areaId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  proveedor: z.string().max(120).optional(),
  modalidad: z.enum(["CONTADO", "CREDITO"]),
  pagoInicial: z.number().min(0).optional(),
  items: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().positive() })).min(1),
});

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ areaTipo: "COMUN", modulo: "receipts", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = receiptSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de entrada inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const paidRes = MoneyCents.fromNonNegativeMajor(parsed.data.pagoInicial ?? 0, "PEN");
  if (!paidRes.ok) return mapDomainError(paidRes.error);

  const services = createCommerceServices();
  const res = await services.commerce.registerReceipt({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    fecha: parsed.data.fecha,
    proveedor: parsed.data.proveedor,
    modalidad: parsed.data.modalidad,
    pagoInicialPen: paidRes.value.cents,
    items: parsed.data.items,
    usuarioId: guard.user.id,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(
    {
      entradaId: res.value.entradaId,
      deudaInicialPen: res.value.deudaInicialPen.toString(),
      saldoPen: res.value.saldoPen.toString(),
      interesBpsAplicado: res.value.interesBpsAplicado,
    },
    { status: 201 },
  );
}
