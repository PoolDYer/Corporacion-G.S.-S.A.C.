import { NextResponse } from "next/server";
import { z } from "zod";
import { createGenericAndBudgetsServices } from "../../../../composition/generic-budgets.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { MoneyCents, asAreaId } from "../../../../shared-kernel";

const kardexSchema = z.object({
  areaId: z.string().uuid(),
  productoId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tipo: z.enum(["ENTRADA", "SALIDA"]),
  cantidad: z.number().int().positive(),
  costoUnitario: z.number().min(0),
  detalle: z.string().max(240).optional(),
  linkedCategoryId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ areaTipo: "PROPIO", modulo: "products", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = kardexSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de kárdex inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const cost = MoneyCents.fromNonNegativeMajor(parsed.data.costoUnitario, "PEN");
  if (!cost.ok) return mapDomainError(cost.error);

  const services = createGenericAndBudgetsServices();
  const res = await services.generic.recordKardex({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    productoId: parsed.data.productoId,
    fecha: parsed.data.fecha,
    tipo: parsed.data.tipo,
    cantidad: parsed.data.cantidad,
    costoUnitarioPen: cost.value.cents,
    detalle: parsed.data.detalle,
    linkedCategoryId: parsed.data.linkedCategoryId,
    usuarioId: guard.user.id,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(
    {
      kardexId: res.value.kardexId,
      newStock: res.value.newStock,
      newAvgCostPen: res.value.newAvgCostPen.toString(),
    },
    { status: 201 },
  );
}
