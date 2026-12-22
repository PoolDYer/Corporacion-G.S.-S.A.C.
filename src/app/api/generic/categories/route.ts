import { NextResponse } from "next/server";
import { z } from "zod";
import { createGenericAndBudgetsServices } from "../../../../composition/generic-budgets.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { asAreaId } from "../../../../shared-kernel";

const templateSchema = z.object({
  action: z.literal("template"),
  areaId: z.string().uuid(),
  rubroKey: z.string().trim().min(2).max(40),
});

const createSchema = z.object({
  action: z.literal("create"),
  areaId: z.string().uuid(),
  tipo: z.enum(["INGRESO", "GASTO"]),
  nombre: z.string().trim().min(2).max(80),
});

const bodySchema = z.discriminatedUnion("action", [templateSchema, createSchema]);

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ areaTipo: "PROPIO", modulo: "expenses", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de categoría inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const services = createGenericAndBudgetsServices();
  if (parsed.data.action === "template") {
    const res = await services.generic.applyRubroTemplate(
      guard.tenant.socioId,
      aid.value,
      parsed.data.rubroKey,
    );
    if (!res.ok) return mapDomainError(res.error);
    return NextResponse.json({ categories: res.value }, { status: 201 });
  }

  const res = await services.generic.createCategory({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    tipo: parsed.data.tipo,
    nombre: parsed.data.nombre,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json({ category: res.value }, { status: 201 });
}
