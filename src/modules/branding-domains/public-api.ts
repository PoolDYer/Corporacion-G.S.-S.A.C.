/**
 * Frontera pública del módulo `branding-domains`.
 * Marca blanca CSS/WCAG AA, PWA dinámica, subdominios y dominios propios (Caddy).
 */
export const MODULE_NAME = "branding-domains" as const;

export {
  ALLOWED_FONTS,
  MAX_UPLOAD_BYTES,
  SURFACE_COLORS,
  THEME_PRESETS,
  WcagContrastPolicy,
  buildBrandCssVariables,
  validateBrandLogoAsset,
  validateImageMagicBytes,
} from "./domain/entities/branding";

export type {
  BrandThemePreset,
  ColorAdaptationResult,
  CustomDomainRecord,
  ResolvedTenantByHost,
  SocioBranding,
} from "./domain/entities/branding";
