import { NextResponse } from "next/server";
import { createGenericAndBudgetsServices } from "../../../composition/generic-budgets.factory";
import { requireSocioRequest } from "../../../infrastructure/http/socio-guard";
import { LimaClock } from "../../../shared-kernel";

export async function GET(request: Request) {
  const guard = await requireSocioRequest({ modulo: "dashboard", action: "read" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const today = new LimaClock().todayLimaIso();
  const month = LimaClock.monthRange(today);
  const from = searchParams.get("from") ?? month.from;
  const to = searchParams.get("to") ?? month.to;
  const currency = searchParams.get("currency") === "USD" ? "USD" : "PEN";

  const services = createGenericAndBudgetsServices();
  const report = await services.budgets.getConsolidatedReport({
    socioId: guard.tenant.socioId,
    from,
    to,
    displayCurrency: currency,
  });

  return NextResponse.json({
    from: report.from,
    to: report.to,
    displayCurrency: report.displayCurrency,
    negocioComun: {
      ...report.negocioComun,
      ingresosPen: report.negocioComun.ingresosPen.toString(),
      gastosPen: report.negocioComun.gastosPen.toString(),
      gananciaNetaPen: report.negocioComun.gananciaNetaPen?.toString() ?? null,
    },
    negocioPropio: {
      ...report.negocioPropio,
      ingresosPen: report.negocioPropio.ingresosPen.toString(),
      gastosPen: report.negocioPropio.gastosPen.toString(),
      gananciaNetaPen: report.negocioPropio.gananciaNetaPen.toString(),
      valorInventarioPen: report.negocioPropio.valorInventarioPen.toString(),
    },
    consolidado: {
      ingresosTotalesPen: report.consolidado.ingresosTotalesPen.toString(),
      gastosTotalesPen: report.consolidado.gastosTotalesPen.toString(),
      gananciaConsolidadaPen: report.consolidado.gananciaConsolidadaPen?.toString() ?? null,
    },
  });
}
