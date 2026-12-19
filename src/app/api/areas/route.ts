import { NextResponse } from "next/server";
import { z } from "zod";
import { createCatalogCurrencyServices } from "../../../composition/catalog-currency.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../infrastructure/http/socio-guard";
import { asAreaId } from "../../../shared-kernel";

const patchAreaSchema = z.object({
  areaId: z.string().uuid(),
  nombreVisible: z.string().trim().min(2).max(80).optional(),
  rubro: z.string().trim().max(80).optional(),
  proveedorDefecto: z.string().trim().max(120).optional(),
  interesCreditoPercent: z.number().min(0).max(100).optional(),
});

export async function GET() {
  const guard = await requireSocioRequest({ modulo: "dashboard", action: "read" });
  if (!guard.ok) return guard.response;

  const services = createCatalogCurrencyServices();
  const areas = await services.catalog.listAreas(guard.tenant.socioId);
  return NextResponse.json({ areas });
}

export async function PATCH(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "branding", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = patchAreaSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Parámetros de área inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const services = createCatalogCurrencyServices();
  const res = await services.catalog.updateAreaConfig({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    nombreVisible: parsed.data.nombreVisible,
    rubro: parsed.data.rubro,
    proveedorDefecto: parsed.data.proveedorDefecto,
    interesCreditoPercent: parsed.data.interesCreditoPercent,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json({ area: res.value });
}
