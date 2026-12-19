import { NextResponse } from "next/server";
import { createCommerceServices } from "../../../../composition/commerce-common.factory";
import { mapDomainError, requireSocioRequest } from "../../../../infrastructure/http/socio-guard";
import { LimaClock, asAreaId } from "../../../../shared-kernel";

export async function GET(request: Request) {
  const guard = await requireSocioRequest({ areaTipo: "COMUN", modulo: "dashboard", action: "read" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const aid = asAreaId(searchParams.get("areaId") ?? "");
  if (!aid.ok) return mapDomainError(aid.error);

  const rawPeriod = searchParams.get("period");
  const period = rawPeriod === "day" || rawPeriod === "week" || rawPeriod === "month" ? rawPeriod : "month";
  const isoDate = searchParams.get("date") ?? new LimaClock().todayLimaIso();

  const services = createCommerceServices();
  const dash = await services.commerce.getDashboard({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    period,
    isoDate,
  });

  return NextResponse.json({
    period: dash.period,
    from: dash.from,
    to: dash.to,
    cash: {
      efectivoCobradoPen: dash.cash.efectivoCobradoPen.toString(),
      totalCajaEjemploPen: dash.cash.totalCajaEjemploPen.toString(),
      cajaNetaPen: dash.cash.cajaNetaPen.toString(),
      disponibleCajaPen: dash.cash.disponibleCajaPen.toString(),
    },
    profits: {
      totalVentasPen: dash.profits.totalVentasPen.toString(),
      margenBrutoPen: dash.profits.margenBrutoPen.toString(),
      totalDescontadoPen: dash.profits.totalDescontadoPen.toString(),
      gananciaNetaPen: dash.profits.gananciaNetaPen === null ? null : dash.profits.gananciaNetaPen.toString(),
      margenNetoPct: dash.profits.margenNetoPct,
      pendienteVerificacionCostos: dash.profits.pendienteVerificacionCostos,
    },
    bankWeeks: dash.bankWeeks.map((w) => ({
      ...w,
      subtotalIngresosPen: w.subtotalIngresosPen.toString(),
      subtotalRetirosPen: w.subtotalRetirosPen.toString(),
      totalSemanalPen: w.totalSemanalPen.toString(),
      totalAcumuladoPen: w.totalAcumuladoPen.toString(),
    })),
  });
}
