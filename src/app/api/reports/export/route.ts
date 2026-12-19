import { NextResponse } from "next/server";
import { createGenericAndBudgetsServices } from "../../../../composition/generic-budgets.factory";
import { mapDomainError, requireSocioRequest } from "../../../../infrastructure/http/socio-guard";
import { LimaClock } from "../../../../shared-kernel";

export async function GET(request: Request) {
  const guard = await requireSocioRequest({ modulo: "reports", action: "read" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "pdf-html" ? "pdf-html" : "xlsx-csv";
  const month = LimaClock.monthRange(new LimaClock().todayLimaIso());
  const from = searchParams.get("from") ?? month.from;
  const to = searchParams.get("to") ?? month.to;

  const services = createGenericAndBudgetsServices();
  const report = await services.budgets.getConsolidatedReport({
    socioId: guard.tenant.socioId,
    from,
    to,
  });
  const exported = services.budgets.exportReport(format, report, guard.tenant.brand);
  if (!exported.ok) return mapDomainError(exported.error);

  return new NextResponse(exported.value.content, {
    status: 200,
    headers: {
      "Content-Type": exported.value.contentType,
      "Content-Disposition": `attachment; filename="${exported.value.filename}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
