import { NextResponse } from "next/server";
import { z } from "zod";
import { createSocioAccessServices } from "../../../composition/socio-platform.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../infrastructure/http/socio-guard";

const addDomainSchema = z.object({ host: z.string().trim().min(4).max(253) });
const verifyDomainSchema = z.object({ domainId: z.string().uuid() });

export async function GET() {
  const guard = await requireSocioRequest({ modulo: "branding", action: "read" });
  if (!guard.ok) return guard.response;

  const services = createSocioAccessServices();
  const domains = await services.manageDomains.list(guard.tenant.socioId);
  const cnameTarget = process.env.CNAME_TARGET ?? `app.${process.env.APP_DOMAIN ?? "corporaciongs.local"}`;
  return NextResponse.json({ domains, cnameTarget });
}

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "branding", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = addDomainSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dominio inválido." }, { status: 400 });
  }

  const services = createSocioAccessServices();
  const res = await services.manageDomains.register(guard.tenant.socioId, parsed.data.host);
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json({ domain: res.value }, { status: 201 });
}

export async function PATCH(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "branding", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = verifyDomainSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "domainId inválido." }, { status: 400 });
  }

  const services = createSocioAccessServices();
  const expectedCnameTarget =
    process.env.CNAME_TARGET ?? `app.${process.env.APP_DOMAIN ?? "corporaciongs.local"}`;
  const res = await services.manageDomains.verify({
    socioId: guard.tenant.socioId,
    domainId: parsed.data.domainId,
    expectedCnameTarget,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(res.value);
}
