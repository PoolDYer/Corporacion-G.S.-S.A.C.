/**
 * Frontera pública del módulo `identity-access`.
 * Autenticación scrypt, sesiones revocables, rate limit y permisos por módulo.
 * Ningún otro módulo puede importar archivos internos fuera de este public-api.
 */
export const MODULE_NAME = "identity-access" as const;

