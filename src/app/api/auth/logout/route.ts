import { NextResponse } from "next/server";
import { createSocioAccessServices } from "../../../../composition/socio-platform.factory";
import {
  SOCIO_SESSION_COOKIE,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ allowPasswordChange: true });
  if (guard.ok) {
    const services = createSocioAccessServices();
    await services.authRepo.revokeSession(guard.tenant.socioId, guard.tokenHash);
  }

  const response = NextResponse.json({ ok: true, purgeSwCache: true });
  response.cookies.set(SOCIO_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
