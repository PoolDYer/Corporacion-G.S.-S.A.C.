import { NextResponse } from "next/server";
import { createPlatformAdminServices } from "../../../../../../composition/platform-admin.factory";
import { requirePlatformAdminSession } from "../../../../../../modules/platform-admin/interface/http/platform-admin-session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const services = createPlatformAdminServices();
  const auth = await requirePlatformAdminSession(services);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const events = await services.listSocios.listEvents(id);
  return NextResponse.json({ events });
}
