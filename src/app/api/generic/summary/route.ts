import { NextResponse } from "next/server";
import { createGenericAndBudgetsServices } from "../../../../composition/generic-budgets.factory";
import { mapDomainError, requireSocioRequest } from "../../../../infrastructure/http/socio-guard";
import { RUBRO_TEMPLATES } from "../../../../modules/generic-business/public-api";
import { LimaClock, asAreaId } from "../../../../shared-kernel";

export async function GET(request: Request) {
  const guard = await requireSocioRequest({ areaTipo: "PROPIO", modulo: "dashboard", action: "read" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const aid = asAreaId(searchParams.get("areaId") ?? "");
  if (!aid.ok) return mapDomainError(aid.error);

  const today = new LimaClock().todayLimaIso();
  const range = LimaClock.monthRange(today);
  const from = searchParams.get("from") ?? range.from;
  const to = searchParams.get("to") ?? range.to;

  const services = createGenericAndBudgetsServices();
  const [summary, categories] = await Promise.all([
    services.generic.getSummary({ socioId: guard.tenant.socioId, areaId: aid.value, from, to }),
    services.generic.listCategories(guard.tenant.socioId, aid.value),
  ]);

  return NextResponse.json({
    summary: {
      from: summary.from,
      to: summary.to,
      totalIngresosPen: summary.totalIngresosPen.toString(),
      totalGastosPen: summary.totalGastosPen.toString(),
      gananciaNetaPen: summary.gananciaNetaPen.toString(),
      valorInventarioPen: summary.valorInventarioPen.toString(),
    },
    categories,
    rubroTemplates: Object.keys(RUBRO_TEMPLATES),
  });
}
