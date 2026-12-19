import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSocioAccessServices } from "../../../../composition/socio-platform.factory";
import {
  SOCIO_SESSION_COOKIE,
  mapDomainError,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";

const loginSchema = z.object({
  email: z.string().trim().min(3),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "";
  const clientIp = hdrs.get("x-real-ip") ?? hdrs.get("x-forwarded-for") ?? "local";

  const services = createSocioAccessServices();
  const tenant = await services.resolveTenant.execute(host);
  if (!tenant) {
    return NextResponse.json({ error: "Espacio de socio no encontrado." }, { status: 404 });
  }

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Ingrese correo y contraseña." }, { status: 400 });
  }

  const res = await services.loginSocio.execute({
    socioId: tenant.socioId,
    socioSlug: tenant.slug,
    socioStatus: tenant.estado,
    email: parsed.data.email,
    password: parsed.data.password,
    clientIp,
  });

  if (!res.ok) return mapDomainError(res.error);

  const response = NextResponse.json({ user: res.value.user });
  response.cookies.set(SOCIO_SESSION_COOKIE, res.value.rawSessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(res.value.expiresAtIso),
  });
  return response;
}
