/**
 * Frontera pública del módulo `identity-access`.
 * Autenticación scrypt, sesiones revocables, rate limit y permisos por módulo.
 */
export const MODULE_NAME = "identity-access" as const;

export { ModulePermissionPolicy } from "./domain/policies/module-permission.policy";
export type {
  AppModuleKey,
  AuthenticatedSocioUser,
  BusinessAreaType,
  ModulePermission,
  SocioRole,
} from "./domain/entities/socio-user";
