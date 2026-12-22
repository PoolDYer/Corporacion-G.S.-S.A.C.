import { NextResponse } from "next/server";
import { z } from "zod";
import { createGenericAndBudgetsServices } from "../../../composition/generic-budgets.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../infrastructure/http/socio-guard";
import { LimaClock, MoneyCents, asAreaId } from "../../../shared-kernel";

const budgetSchema = z.object({
  areaId: z.string().uuid(),
  categoriaId: z.string().uuid(),
  periodo: z.string().regex(/^\d{4}-\d{2}$/),
  monto: z.number().positive(),
});

export async function GET(request: Request) {
  const guard = await requireSocioRequest({ modulo: "budgets", action: "read" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const aid = asAreaId(searchParams.get("areaId") ?? "");
  if (!aid.ok) return mapDomainError(aid.error);
  const periodo = searchParams.get("periodo") ?? LimaClock.yearMonth(new LimaClock().todayLimaIso());

  const services = createGenericAndBudgetsServices();
  const items = await services.budgets.evaluateBudgets(guard.tenant.socioId, aid.value, periodo);
  return NextResponse.json({
    periodo,
    items: items.map((b) => ({
      presupuestoId: b.presupuestoId,
      categoriaId: b.categoriaId,
      categoriaNombre: b.categoriaNombre,
      periodo: b.periodo,
      presupuestoPen: b.presupuestadoPen.toString(),
      gastadoPen: b.ejecutadoPen.toString(),
      porcentaje: b.porcentaje,
      nivel: b.nivel,
    })),
  });
}

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "budgets", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = budgetSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de presupuesto inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const money = MoneyCents.fromNonNegativeMajor(parsed.data.monto, "PEN");
  if (!money.ok) return mapDomainError(money.error);

  const services = createGenericAndBudgetsServices();
  const res = await services.budgets.setBudget({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    categoriaId: parsed.data.categoriaId,
    periodo: parsed.data.periodo,
    montoPen: money.value.cents,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(res.value, { status: 201 });
}
