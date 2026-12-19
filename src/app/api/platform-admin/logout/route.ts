import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createPlatformAdminServices } from "../../../../composition/platform-admin.factory";
import {
  PLATFORM_SESSION_COOKIE,
  verifyMutationOrigin,
} from "../../../../modules/platform-admin/interface/http/platform-admin-session";

export async function POST(request: Request) {
  const originError = verifyMutationOrigin(request);
  if (originError) return originError;

  const rawToken = (await cookies()).get(PLATFORM_SESSION_COOKIE)?.value;
  if (rawToken) {
    const services = createPlatformAdminServices();
    await services.authRepo.revokeSession(services.hasher.hashSessionToken(rawToken));
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(PLATFORM_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
