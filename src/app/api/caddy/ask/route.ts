import { NextResponse } from "next/server";
import { createSocioAccessServices } from "../../../../composition/socio-platform.factory";

/**
 * Endpoint interno para Caddy On-Demand TLS (RNF-007, MQ-05).
 * Política estricta fail-closed: solo responde 200 para hosts verificados o admin.
 * En producción Caddy bloquea cualquier acceso externo a /api/caddy/*.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const domain = searchParams.get("domain");

  try {
    const services = createSocioAccessServices();
    const allowed = await services.authorizeCaddy.execute(domain);
    return new NextResponse(null, { status: allowed ? 200 : 404 });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
