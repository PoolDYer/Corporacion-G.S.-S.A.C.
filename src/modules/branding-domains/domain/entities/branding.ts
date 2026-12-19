import { HexColor, ValidationError, err, ok, type Result, type TenantId } from "../../../../shared-kernel";

export interface SocioBranding {
  readonly socioId: TenantId;
  readonly nombrePanel: string;
  readonly logoClaroUrl: string | null;
  readonly logoOscuroUrl: string | null;
  readonly iconoPwaUrl: string | null;
  readonly colorPrimario: string;
  readonly colorSecundario: string;
  readonly colorAcento: string;
  readonly tipografia: string;
  readonly modo: "light" | "dark";
}

export interface CustomDomainRecord {
  readonly id: string;
  readonly socioId: TenantId;
  readonly host: string;
  readonly tipo: "SUBDOMINIO" | "PROPIO";
  readonly verificado: boolean;
  readonly verificadoEn: string | null;
}

export interface ResolvedTenantByHost {
  readonly socioId: TenantId;
  readonly slug: string;
  readonly nombreComercial: string;
  readonly estado: "ACTIVO" | "SUSPENDIDO";
  readonly host: string;
  readonly brand: SocioBranding;
}

export interface BrandThemePreset {
  readonly id: string;
  readonly nombre: string;
  readonly colorPrimario: string;
  readonly colorSecundario: string;
  readonly colorAcento: string;
  readonly modo: "light" | "dark";
}

export const ALLOWED_FONTS = [
  "system-ui",
  "Inter",
  "Plus Jakarta Sans",
  "DM Sans",
  "Roboto",
  "Montserrat",
] as const;

export const THEME_PRESETS: readonly BrandThemePreset[] = [
  { id: "corporativo-azul", nombre: "Corporativo Azul", colorPrimario: "#1d4ed8", colorSecundario: "#0f172a", colorAcento: "#0284c7", modo: "light" },
  { id: "esmeralda", nombre: "Esmeralda", colorPrimario: "#047857", colorSecundario: "#064e3b", colorAcento: "#0f766e", modo: "light" },
  { id: "terracota", nombre: "Terracota", colorPrimario: "#c2410c", colorSecundario: "#1c1917", colorAcento: "#b45309", modo: "light" },
  { id: "indigo", nombre: "Índigo Ejecutivo", colorPrimario: "#4338ca", colorSecundario: "#1e1b4b", colorAcento: "#6d28d9", modo: "light" },
  { id: "vino", nombre: "Borgoña", colorPrimario: "#9f1239", colorSecundario: "#1f2937", colorAcento: "#be123c", modo: "light" },
  { id: "grafito-oscuro", nombre: "Grafito Oscuro", colorPrimario: "#60a5fa", colorSecundario: "#1e293b", colorAcento: "#38bdf8", modo: "dark" },
];

export const SURFACE_COLORS = {
  light: { bg: "#f8fafc", card: "#ffffff", ink: "#0f172a", muted: "#475569", border: "#e2e8f0" },
  dark: { bg: "#0b1120", card: "#111827", ink: "#f8fafc", muted: "#94a3b8", border: "#1f2937" },
} as const;

export class WcagContrastPolicy {
  static validatePalette(input: {
    readonly colorPrimario: string;
    readonly colorSecundario: string;
    readonly colorAcento: string;
    readonly modo: "light" | "dark";
  }): Result<
    {
      readonly primary: HexColor;
      readonly secondary: HexColor;
      readonly accent: HexColor;
      readonly onPrimary: HexColor;
      readonly contrastRatio: number;
    },
    ValidationError
  > {
    const primaryRes = HexColor.create(input.colorPrimario);
    if (!primaryRes.ok) return primaryRes;
    const secondaryRes = HexColor.create(input.colorSecundario);
    if (!secondaryRes.ok) return secondaryRes;
    const accentRes = HexColor.create(input.colorAcento);
    if (!accentRes.ok) return accentRes;

    const surfaceBg = HexColor.create(SURFACE_COLORS[input.modo].card);
    if (!surfaceBg.ok) return surfaceBg;

    const primaryVsSurface = primaryRes.value.contrastRatio(surfaceBg.value);
    if (!primaryRes.value.meetsWcagAAUiComponent(surfaceBg.value)) {
      return err(
        new ValidationError(
          `El color primario ${primaryRes.value.value} tiene contraste insuficiente (${primaryVsSurface}:1) sobre el fondo ${input.modo}; se requiere al menos 3.0:1 (WCAG AA).`,
          { contrastRatio: primaryVsSurface },
        ),
      );
    }

    const onPrimary = primaryRes.value.pickReadableForeground();
    const buttonTextContrast = primaryRes.value.contrastRatio(onPrimary);
    if (!primaryRes.value.meetsWcagAANormalText(onPrimary)) {
      return err(
        new ValidationError(
          `El color primario ${primaryRes.value.value} no logra contraste de texto WCAG AA (≥ 4.5:1) ni con blanco ni con tinta oscura (${buttonTextContrast}:1).`,
          { contrastRatio: buttonTextContrast },
        ),
      );
    }

    return ok({
      primary: primaryRes.value,
      secondary: secondaryRes.value,
      accent: accentRes.value,
      onPrimary,
      contrastRatio: buttonTextContrast,
    });
  }
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (RNF-009)

/**
 * Validación por magic bytes (RNF-009) sin confiar en la extensión ni Content-Type.
 */
export function validateImageMagicBytes(
  buffer: Uint8Array,
): Result<{ readonly format: "png" | "jpeg" | "webp" }, ValidationError> {
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
    return err(new ValidationError("La imagen debe pesar entre 1 byte y 5 MB."));
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.byteLength >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return ok({ format: "png" });
  }
  // JPEG: FF D8 FF
  if (buffer.byteLength >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return ok({ format: "jpeg" });
  }
  // WebP: RIFF....WEBP
  if (
    buffer.byteLength >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return ok({ format: "webp" });
  }
  return err(
    new ValidationError("Formato de imagen no permitido. Solo se aceptan PNG, JPEG o WebP válidos."),
  );
}

export function buildBrandCssVariables(brand: SocioBranding): string {
  const surface = SURFACE_COLORS[brand.modo];
  const primaryHex = HexColor.create(brand.colorPrimario);
  const onPrimary = primaryHex.ok ? primaryHex.value.pickReadableForeground().value : "#ffffff";
  const font = ALLOWED_FONTS.includes(brand.tipografia as (typeof ALLOWED_FONTS)[number])
    ? brand.tipografia
    : "system-ui";
  return [
    `:root {`,
    `  --brand-primary: ${brand.colorPrimario};`,
    `  --brand-on-primary: ${onPrimary};`,
    `  --brand-secondary: ${brand.colorSecundario};`,
    `  --brand-accent: ${brand.colorAcento};`,
    `  --surface-bg: ${surface.bg};`,
    `  --surface-card: ${surface.card};`,
    `  --text-ink: ${surface.ink};`,
    `  --text-muted: ${surface.muted};`,
    `  --border-line: ${surface.border};`,
    `  --font-brand: "${font}", system-ui, sans-serif;`,
    `}`,
  ].join("\n");
}
