import { NextResponse } from "next/server";
import { createPlatformAdminServices } from "../../../../composition/platform-admin.factory";
import {
  PLATFORM_SESSION_COOKIE,
  domainErrorToHttp,
  verifyMutationOrigin,
} from "../../../../modules/platform-admin/interface/http/platform-admin-session";
import { platformLoginSchema } from "../../../../modules/platform-admin/interface/http/schemas";

export async function POST(request: Request) {
  const originError = verifyMutationOrigin(request);
  if (originError) return originError;

  const parsed = platformLoginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos inválidos." },
      { status: 400 },
    );
  }

  const services = createPlatformAdminServices();
  const result = await services.authenticate.execute(parsed.data);
  if (!result.ok) return domainErrorToHttp(result.error);

  const response = NextResponse.json({ admin: result.value.admin });
  response.cookies.set(PLATFORM_SESSION_COOKIE, result.value.rawSessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(result.value.expiresAtIso),
  });
  return response;
}
