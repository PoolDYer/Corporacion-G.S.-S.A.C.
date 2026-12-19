import { NextResponse } from "next/server";
import { createPlatformAdminServices } from "../../../../../../composition/platform-admin.factory";
import {
  domainErrorToHttp,
  requirePlatformAdminSession,
  verifyMutationOrigin,
} from "../../../../../../modules/platform-admin/interface/http/platform-admin-session";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = verifyMutationOrigin(request);
  if (originError) return originError;

  const services = createPlatformAdminServices();
  const auth = await requirePlatformAdminSession(services);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const result = await services.resetOwnerPassword.execute({
    socioId: id,
    platformAdminId: auth.admin.id,
  });

  if (!result.ok) return domainErrorToHttp(result.error);
  return NextResponse.json(result.value);
}
