import { NextResponse } from "next/server";
import { z } from "zod";
import { createSocioAccessServices } from "../../../composition/socio-platform.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../infrastructure/http/socio-guard";
import { THEME_PRESETS } from "../../../modules/branding-domains/public-api";

const brandingSchema = z.object({
  nombrePanel: z.string().trim().min(2).max(80),
  colorPrimario: z.string().trim(),
  colorSecundario: z.string().trim(),
  colorAcento: z.string().trim(),
  tipografia: z.string().trim(),
  modo: z.enum(["light", "dark"]),
});

export async function GET() {
  const guard = await requireSocioRequest({ modulo: "branding", action: "read" });
  if (!guard.ok) return guard.response;

  const services = createSocioAccessServices();
  const brand = await services.brandingRepo.getBranding(guard.tenant.socioId);
  return NextResponse.json({ brand, presets: THEME_PRESETS });
}

export async function PUT(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "branding", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = brandingSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de marca inválidos." }, { status: 400 });
  }

  const services = createSocioAccessServices();
  const res = await services.updateBranding.execute({
    socioId: guard.tenant.socioId,
    ...parsed.data,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(res.value);
}
