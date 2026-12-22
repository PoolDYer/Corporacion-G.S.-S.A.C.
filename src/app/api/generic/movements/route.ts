import { NextResponse } from "next/server";
import { z } from "zod";
import { createGenericAndBudgetsServices } from "../../../../composition/generic-budgets.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { MoneyCents, asAreaId } from "../../../../shared-kernel";

const movementSchema = z.object({
  areaId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tipo: z.enum(["INGRESO", "GASTO"]),
  categoriaId: z.string().uuid(),
  detalle: z.string().trim().min(2).max(240),
  monto: z.number().positive(),
  moneda: z.enum(["PEN", "USD"]).optional(),
  tipoCambio: z.number().positive().optional(),
});

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ areaTipo: "PROPIO", modulo: "expenses", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = movementSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos del movimiento inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const moneda = parsed.data.moneda ?? "PEN";
  const tc = moneda === "USD" ? (parsed.data.tipoCambio ?? 3.75) : 1;
  const orig = MoneyCents.fromNonNegativeMajor(parsed.data.monto, moneda);
  if (!orig.ok) return mapDomainError(orig.error);

  const penMajor = moneda === "USD" ? Number((parsed.data.monto * tc).toFixed(2)) : parsed.data.monto;
  const pen = MoneyCents.fromNonNegativeMajor(penMajor, "PEN");
  if (!pen.ok) return mapDomainError(pen.error);

  const services = createGenericAndBudgetsServices();
  const res = await services.generic.recordMovement({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    fecha: parsed.data.fecha,
    tipo: parsed.data.tipo,
    categoriaId: parsed.data.categoriaId,
    detalle: parsed.data.detalle,
    montoPen: pen.value.cents,
    monedaOriginal: moneda,
    montoOriginalCents: orig.value.cents,
    tipoCambio: tc,
    usuarioId: guard.user.id,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(res.value, { status: 201 });
}
