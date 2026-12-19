import { NextResponse } from "next/server";
import { createPlatformAdminServices } from "../../../../composition/platform-admin.factory";
import { requirePlatformAdminSession } from "../../../../modules/platform-admin/interface/http/platform-admin-session";

export async function GET() {
  const services = createPlatformAdminServices();
  const auth = await requirePlatformAdminSession(services);
  if (!auth.ok) return auth.response;

  const health = await services.authRepo.checkDbHealth();
  return NextResponse.json({ admin: auth.admin, health });
}
