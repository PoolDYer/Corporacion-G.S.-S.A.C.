import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { DomainError } from "../../../../shared-kernel";
import type { PlatformAdminUser } from "../../domain/entities/socio";
import type {
  IPasswordHasher,
  IPlatformAdminAuthRepository,
} from "../../domain/ports/platform-admin.ports";

export const PLATFORM_SESSION_COOKIE = "gs_platform_session";

export function verifyMutationOrigin(request: Request): NextResponse | null {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) {
    return NextResponse.json({ error: "Origen de solicitud inválido." }, { status: 403 });
  }
  try {
    const parsed = new URL(origin);
    const allowedProtocol = parsed.protocol === "http:" || parsed.protocol === "https:";
    if (!allowedProtocol || parsed.host !== host) {
      return NextResponse.json({ error: "Origen de solicitud no permitido." }, { status: 403 });
    }
    return null;
  } catch {
    return NextResponse.json({ error: "Origen de solicitud inválido." }, { status: 403 });
  }
}

export async function requirePlatformAdminSession(deps: {
  readonly authRepo: IPlatformAdminAuthRepository;
  readonly hasher: IPasswordHasher;
}): Promise<
  | { readonly ok: true; readonly admin: PlatformAdminUser; readonly tokenHash: string }
  | { readonly ok: false; readonly response: NextResponse }
> {
  const rawToken = (await cookies()).get(PLATFORM_SESSION_COOKIE)?.value;
  if (!rawToken) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Inicia sesión como administrador de plataforma." }, { status: 401 }),
    };
  }
  const tokenHash = deps.hasher.hashSessionToken(rawToken);
  const admin = await deps.authRepo.findSessionAdmin(tokenHash);
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sesión expirada o revocada." }, { status: 401 }),
    };
  }
  return { ok: true, admin, tokenHash };
}

export function domainErrorToHttp(error: DomainError): NextResponse {
  return NextResponse.json(
    { error: error.message, code: error.code, details: error.details },
    { status: error.httpStatus },
  );
}
