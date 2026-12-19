import { NextResponse } from "next/server";
import { createCatalogCurrencyServices } from "../../../../composition/catalog-currency.factory";
import { requireSocioRequest } from "../../../../infrastructure/http/socio-guard";
import { LimaClock } from "../../../../shared-kernel";

export async function GET() {
  const guard = await requireSocioRequest({ modulo: "dashboard", action: "read" });
  if (!guard.ok) return guard.response;

  const services = createCatalogCurrencyServices();
  const today = new LimaClock().todayLimaIso();
  const rate = await services.rateRepo.findLatestOnOrBefore(today);
  return NextResponse.json({ dateLima: today, rate });
}
