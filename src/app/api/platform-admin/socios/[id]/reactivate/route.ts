import { NextResponse } from "next/server";
import { createPlatformAdminServices } from "../../../../../../composition/platform-admin.factory";
import {
  domainErrorToHttp,
  requirePlatformAdminSession,
  verifyMutationOrigin,
} from "../../../../../../modules/platform-admin/interface/http/platform-admin-session";
import { reactivateSocioSchema } from "../../../../../../modules/platform-admin/interface/http/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = verifyMutationOrigin(request);
  if (originError) return originError;

  const services = createPlatformAdminServices();
  const auth = await requirePlatformAdminSession(services);
  if (!auth.ok) return auth.response;

  const parsed = reactivateSocioSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos inválidos." },
      { status: 400 },
    );
  }

  const { id } = await context.params;
  const result = await services.reactivateSocio.execute({
    socioId: id,
    platformAdminId: auth.admin.id,
    motivo: parsed.data.motivo,
  });

  if (!result.ok) return domainErrorToHttp(result.error);
  return NextResponse.json({ socio: result.value });
}
