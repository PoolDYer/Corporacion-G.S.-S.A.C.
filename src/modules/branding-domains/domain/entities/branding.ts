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

export interface ColorAdaptationResult {
  readonly original: string;
  readonly adapted: string;
  readonly changed: boolean;
  readonly surfaceRatio: number;
  readonly buttonRatio: number;
  readonly onPrimary: string;
  readonly passesWcagAA: boolean;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s, l };
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round(Math.max(0, Math.min(255, (v + m) * 255)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export class WcagContrastPolicy {
  /**
   * Evalúa el contraste real del color primario frente al fondo del modo seleccionado
   * y al texto del botón (blanco o tinta oscura).
   */
  static evaluateColorForMode(hexInput: string, modo: "light" | "dark"): ColorAdaptationResult | null {
    const colorRes = HexColor.create(hexInput);
    const surfaceRes = HexColor.create(SURFACE_COLORS[modo].card);
    if (!colorRes.ok || !surfaceRes.ok) return null;

    const surfaceRatio = colorRes.value.contrastRatio(surfaceRes.value);
    const onPrimary = colorRes.value.pickReadableForeground();
    const buttonRatio = colorRes.value.contrastRatio(onPrimary);
    const passesWcagAA =
      colorRes.value.meetsWcagAAUiComponent(surfaceRes.value) &&
      colorRes.value.meetsWcagAANormalText(onPrimary);

    return {
      original: colorRes.value.value,
      adapted: colorRes.value.value,
      changed: false,
      surfaceRatio,
      buttonRatio,
      onPrimary: onPrimary.value,
      passesWcagAA,
    };
  }

  /**
   * Adapta automáticamente la luminosidad de un color conservando exactamente su matiz (hue)
   * elegido por el socio hasta cumplir WCAG AA en el modo seleccionado (claro u oscuro).
   */
  static adaptColorForMode(hexInput: string, modo: "light" | "dark"): ColorAdaptationResult | null {
    const current = this.evaluateColorForMode(hexInput, modo);
    if (!current) return null;
    if (current.passesWcagAA) return current;

    const surfaceRes = HexColor.create(SURFACE_COLORS[modo].card);
    if (!surfaceRes.ok) return current;

    const { h, s, l } = hexToHsl(current.original);
    const step = modo === "dark" ? 0.015 : -0.015;
    let candidateL = l;

    for (let i = 0; i < 60; i++) {
      candidateL = Math.max(0.12, Math.min(0.88, candidateL + step));
      const candidateHex = hslToHex(h, s, candidateL);
      const candidateRes = HexColor.create(candidateHex);
      if (!candidateRes.ok) continue;

      const sRatio = candidateRes.value.contrastRatio(surfaceRes.value);
      const onPrimary = candidateRes.value.pickReadableForeground();
      const bRatio = candidateRes.value.contrastRatio(onPrimary);

      if (sRatio >= 3.3 && bRatio >= 4.5) {
        return {
          original: current.original,
          adapted: candidateRes.value.value,
          changed: true,
          surfaceRatio: sRatio,
          buttonRatio: bRatio,
          onPrimary: onPrimary.value,
          passesWcagAA: true,
        };
      }
    }

    return current;
  }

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

const DANGEROUS_SVG_PATTERN =
  /<\s*(?:script|foreignobject|iframe|object|embed|applet|meta|link)\b|\bon[a-z]+\s*=|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html/i;

/**
 * Valida activos de logotipo de marca blanca: PNG, JPEG, WebP (magic bytes) y SVG seguro
 * (rechazando estrictamente cualquier vector XSS como <script>, event handlers o foreignObject).
 */
export function validateBrandLogoAsset(
  buffer: Uint8Array,
): Result<{ readonly format: "png" | "jpg" | "webp" | "svg"; readonly mimeType: string }, ValidationError> {
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
    return err(new ValidationError("El logotipo debe pesar entre 1 byte y 5 MB."));
  }

  const raster = validateImageMagicBytes(buffer);
  if (raster.ok) {
    if (raster.value.format === "png") return ok({ format: "png", mimeType: "image/png" });
    if (raster.value.format === "jpeg") return ok({ format: "jpg", mimeType: "image/jpeg" });
    return ok({ format: "webp", mimeType: "image/webp" });
  }

  // Verificar si es un SVG XML estático seguro
  const text = new TextDecoder("utf-8", { fatal: false }).decode(buffer).trim();
  const startsAsSvg = /^(?:<\?xml[\s\S]*?\?>\s*)?(?:<!DOCTYPE\s+svg[\s\S]*?>\s*)?<svg[\s>]/i.test(text);
  const closesSvg = /<\/svg\s*>$/i.test(text);
  if (!startsAsSvg || !closesSvg) {
    return err(
      new ValidationError("Formato no soportado. Sube un logotipo válido en formato PNG, JPG, WebP o SVG."),
    );
  }
  if (DANGEROUS_SVG_PATTERN.test(text)) {
    return err(
      new ValidationError("El archivo SVG contiene scripts o atributos activos no permitidos por seguridad."),
    );
  }
  return ok({ format: "svg", mimeType: "image/svg+xml" });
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
