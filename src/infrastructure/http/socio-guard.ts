import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import type { DomainError } from "../../shared-kernel";
import type { ResolvedTenantByHost } from "../../modules/branding-domains/public-api";
import {
  ModulePermissionPolicy,
  type AppModuleKey,
  type AuthenticatedSocioUser,
  type BusinessAreaType,
} from "../../modules/identity-access/public-api";
import { createSocioAccessServices } from "../../composition/socio-platform.factory";

export const SOCIO_SESSION_COOKIE = "gs_socio_session";

export function verifyCsrfOrigin(request: Request): NextResponse | null {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) {
    return NextResponse.json({ error: "Origen de solicitud inválido." }, { status: 403 });
  }
  try {
    const parsed = new URL(origin);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.host !== host) {
      return NextResponse.json({ error: "Origen no permitido." }, { status: 403 });
    }
    return null;
  } catch {
    return NextResponse.json({ error: "Origen inválido." }, { status: 403 });
  }
}

export function mapDomainError(error: DomainError): NextResponse {
  return NextResponse.json(
    { error: error.message, code: error.code, details: error.details },
    { status: error.httpStatus },
  );
}

/**
 * Chain of Responsibility (Guards HTTP):
 * 1. HostTenantResolver → 2. SocioStatusGuard → 3. SessionAuthGuard →
 * 4. PasswordChangeGuard → 5. ModulePolicyGuard
 */
export async function requireSocioRequest(options?: {
  readonly areaTipo?: BusinessAreaType;
  readonly modulo?: AppModuleKey;
  readonly action?: "read" | "write";
  readonly allowPasswordChange?: boolean;
}): Promise<
  | {
      readonly ok: true;
      readonly tenant: ResolvedTenantByHost;
      readonly user: AuthenticatedSocioUser;
      readonly tokenHash: string;
    }
  | { readonly ok: false; readonly response: NextResponse }
> {
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "";
  const services = createSocioAccessServices();

  const tenant = await services.resolveTenant.execute(host);
  if (!tenant) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Espacio de socio no reconocido." }, { status: 404 }),
    };
  }
  if (tenant.estado === "SUSPENDIDO") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Esta cuenta está suspendida. Contacte al administrador de la plataforma.",
          code: "SOCIO_SUSPENDED",
        },
        { status: 403 },
      ),
    };
  }

  const rawToken = (await cookies()).get(SOCIO_SESSION_COOKIE)?.value;
  if (!rawToken) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Inicia sesión para continuar." }, { status: 401 }),
    };
  }

  const tokenHash = services.hasher.hashSessionToken(rawToken);
  const user = await services.authRepo.findSessionUser(tenant.socioId, tokenHash);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sesión expirada o revocada." }, { status: 401 }),
    };
  }

  if (!options?.allowPasswordChange && user.mustChangePassword) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Debes cambiar tu contraseña temporal para continuar.", code: "PASSWORD_CHANGE_REQUIRED" },
        { status: 403 },
      ),
    };
  }

  if (options?.modulo) {
    const areaTipo = options.areaTipo ?? "COMUN";
    const action = options.action ?? "read";
    if (!ModulePermissionPolicy.canAccess(user, areaTipo, options.modulo, action)) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Sin permisos para este módulo." }, { status: 403 }),
      };
    }
  }

  return { ok: true, tenant, user, tokenHash };
}
