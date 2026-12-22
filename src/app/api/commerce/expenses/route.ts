import { NextResponse } from "next/server";
import { z } from "zod";
import { createCommerceServices } from "../../../../composition/commerce-common.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { MoneyCents, asAreaId } from "../../../../shared-kernel";

const expenseSchema = z.object({
  areaId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tipo: z.enum(["OPERATING", "FIXED"]),
  detalle: z.string().trim().min(2).max(240),
  monto: z.number().positive(),
});

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ areaTipo: "COMUN", modulo: "expenses", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = expenseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de gasto inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const money = MoneyCents.fromNonNegativeMajor(parsed.data.monto, "PEN");
  if (!money.ok) return mapDomainError(money.error);

  const services = createCommerceServices();
  const res = await services.commerce.recordExpense({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    fecha: parsed.data.fecha,
    tipo: parsed.data.tipo,
    detalle: parsed.data.detalle,
    montoPen: money.value.cents,
    usuarioId: guard.user.id,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(res.value, { status: 201 });
}
