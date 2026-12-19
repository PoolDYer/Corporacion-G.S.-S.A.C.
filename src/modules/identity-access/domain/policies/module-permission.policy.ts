import type {
  AppModuleKey,
  AuthenticatedSocioUser,
  BusinessAreaType,
} from "../entities/socio-user";

const OWNER_ONLY_MODULES = new Set<AppModuleKey>(["branding", "team"]);

/**
 * Policy / Specification Pattern:
 * - SOCIO_OWNER tiene control total dentro de su espacio privado.
 * - SOCIO_COLLABORATOR se rige por su tabla de permisos granulares por (área, módulo),
 *   preparada para los perfiles que el cliente defina a futuro sin cambiar código.
 */
export class ModulePermissionPolicy {
  static canAccess(
    user: AuthenticatedSocioUser,
    areaTipo: BusinessAreaType,
    modulo: AppModuleKey,
    action: "read" | "write",
  ): boolean {
    if (!user.active) return false;
    if (user.role === "SOCIO_OWNER") return true;
    if (OWNER_ONLY_MODULES.has(modulo)) return false;

    const grant = user.permissions.find(
      (p) => p.areaTipo === areaTipo && p.modulo === modulo,
    );
    if (!grant) return false;
    return action === "read" ? grant.puedeLeer || grant.puedeEscribir : grant.puedeEscribir;
  }
}

export const RATE_LIMIT_MAX_ATTEMPTS = 10;
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutos (RNF-005)
export const SOCIO_SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 horas (RNF-004)
