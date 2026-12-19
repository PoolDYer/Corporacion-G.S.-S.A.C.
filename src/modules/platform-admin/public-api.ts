/**
 * Frontera pública del módulo `platform-admin`.
 * Ciclo de vida de socios (alta, suspensión, reactivación). Sin acceso a finanzas.
 * Ningún otro módulo puede importar archivos internos fuera de este public-api.
 */
export const MODULE_NAME = "platform-admin" as const;

export const PLATFORM_ADMIN_EVENTS = {
  SOCIO_CREATED: "SocioCreated",
  SOCIO_SUSPENDED: "SocioSuspended",
  SOCIO_REACTIVATED: "SocioReactivated",
  SOCIO_OWNER_PASSWORD_RESET: "SocioOwnerPasswordReset",
} as const;

export type {
  PlatformAdminUser,
  SocioEventAction,
  SocioEventRecord,
  SocioStatus,
  SocioSummary,
} from "./domain/entities/socio";
