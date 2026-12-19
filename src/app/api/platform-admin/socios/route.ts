import { NextResponse } from "next/server";
import { createPlatformAdminServices } from "../../../../composition/platform-admin.factory";
import {
  domainErrorToHttp,
  requirePlatformAdminSession,
  verifyMutationOrigin,
} from "../../../../modules/platform-admin/interface/http/platform-admin-session";
import { createSocioSchema } from "../../../../modules/platform-admin/interface/http/schemas";

export async function GET() {
  const services = createPlatformAdminServices();
  const auth = await requirePlatformAdminSession(services);
  if (!auth.ok) return auth.response;

  const socios = await services.listSocios.execute();
  return NextResponse.json({ socios });
}

export async function POST(request: Request) {
  const originError = verifyMutationOrigin(request);
  if (originError) return originError;

  const services = createPlatformAdminServices();
  const auth = await requirePlatformAdminSession(services);
  if (!auth.ok) return auth.response;

  const parsed = createSocioSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos inválidos." },
      { status: 400 },
    );
  }

  const baseDomain = process.env.APP_DOMAIN ?? "corporaciongs.local";
  const result = await services.createSocio.execute({
    ...parsed.data,
    platformAdminId: auth.admin.id,
    baseDomain,
  });

  if (!result.ok) return domainErrorToHttp(result.error);
  return NextResponse.json(result.value, { status: 201 });
}
