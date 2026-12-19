import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  THEME_PRESETS,
  WcagContrastPolicy,
  buildBrandCssVariables,
  validateBrandLogoAsset,
  validateImageMagicBytes,
} from "../../../src/modules/branding-domains/public-api";
import {
  ModulePermissionPolicy,
  type AuthenticatedSocioUser,
} from "../../../src/modules/identity-access/public-api";
import { asTenantId, asUserId, isErr, isOk } from "../../../src/shared-kernel";

describe("Marca Blanca WCAG AA, Magic Bytes, Permisos y Service Worker PWA (MQ-13, MQ-14)", () => {
  it("las 6 plantillas predefinidas cumplen contraste WCAG AA (MQ-13)", () => {
    assert.equal(THEME_PRESETS.length, 6);
    for (const preset of THEME_PRESETS) {
      const check = WcagContrastPolicy.validatePalette({
        colorPrimario: preset.colorPrimario,
        colorSecundario: preset.colorSecundario,
        colorAcento: preset.colorAcento,
        modo: preset.modo,
      });
      assert.ok(isOk(check), `Preset ${preset.id} falló contraste WCAG AA`);
      assert.ok(check.value.contrastRatio >= 4.5);
    }

    // Color ilegible sobre fondo claro debe ser rechazado
    const bad = WcagContrastPolicy.validatePalette({
      colorPrimario: "#f8fafc",
      colorSecundario: "#0f172a",
      colorAcento: "#0ea5e9",
      modo: "light",
    });
    assert.ok(isErr(bad));
  });

  it("adaptColorForMode adecua #9f1239 a modo oscuro y #60a5fa a modo claro conservando el matiz (WCAG AA)", () => {
    const darkAdapted = WcagContrastPolicy.adaptColorForMode("#9f1239", "dark");
    assert.ok(darkAdapted);
    assert.equal(darkAdapted.changed, true);
    assert.equal(darkAdapted.passesWcagAA, true);
    assert.ok(darkAdapted.surfaceRatio >= 3.0);
    const checkDark = WcagContrastPolicy.validatePalette({
      colorPrimario: darkAdapted.adapted,
      colorSecundario: "#1f2937",
      colorAcento: "#be123c",
      modo: "dark",
    });
    assert.ok(isOk(checkDark), "El tono borgoña adaptado a modo oscuro debe aprobar validatePalette");

    const lightAdapted = WcagContrastPolicy.adaptColorForMode("#60a5fa", "light");
    assert.ok(lightAdapted);
    assert.equal(lightAdapted.changed, true);
    assert.equal(lightAdapted.passesWcagAA, true);
    const checkLight = WcagContrastPolicy.validatePalette({
      colorPrimario: lightAdapted.adapted,
      colorSecundario: "#0f172a",
      colorAcento: "#0284c7",
      modo: "light",
    });
    assert.ok(isOk(checkLight), "El tono azul adaptado a modo claro debe aprobar validatePalette");
  });

  it("buildBrandCssVariables genera variables CSS dinámicas válidas", () => {
    const tid = asTenantId("550e8400-e29b-41d4-a716-446655440000");
    assert.ok(isOk(tid));
    const css = buildBrandCssVariables({
      socioId: tid.value,
      nombrePanel: "Mi Panel",
      logoClaroUrl: null,
      logoOscuroUrl: null,
      iconoPwaUrl: null,
      colorPrimario: "#047857",
      colorSecundario: "#064e3b",
      colorAcento: "#0f766e",
      tipografia: "Inter",
      modo: "light",
    });
    assert.ok(css.includes("--brand-primary: #047857;"));
    assert.ok(css.includes("--brand-on-primary: #ffffff;"));
  });

  it("validateImageMagicBytes acepta PNG/JPEG/WebP y rechaza scripts disfrazados (RNF-009)", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const svgScript = new TextEncoder().encode("<svg><script>alert(1)</script></svg>");

    assert.ok(isOk(validateImageMagicBytes(png)));
    assert.ok(isOk(validateImageMagicBytes(jpg)));
    assert.ok(isOk(validateImageMagicBytes(webp)));
    assert.ok(isErr(validateImageMagicBytes(svgScript)));
    assert.ok(isErr(validateImageMagicBytes(new Uint8Array(0))));
  });

  it("validateBrandLogoAsset acepta PNG, JPG, WebP y SVG estático limpio, pero bloquea SVG con XSS", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const cleanSvg = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="#1d4ed8"/></svg>',
    );
    const xssSvg1 = new TextEncoder().encode('<svg onload="alert(1)"><rect width="10" height="10"/></svg>');
    const xssSvg2 = new TextEncoder().encode('<svg><script>alert(1)</script></svg>');

    const rPng = validateBrandLogoAsset(png);
    const rJpg = validateBrandLogoAsset(jpg);
    const rSvg = validateBrandLogoAsset(cleanSvg);
    assert.ok(isOk(rPng) && rPng.value.format === "png");
    assert.ok(isOk(rJpg) && rJpg.value.format === "jpg");
    assert.ok(isOk(rSvg) && rSvg.value.format === "svg");

    assert.ok(isErr(validateBrandLogoAsset(xssSvg1)));
    assert.ok(isErr(validateBrandLogoAsset(xssSvg2)));
  });

  it("ModulePermissionPolicy da acceso total a SOCIO_OWNER y granular a SOCIO_COLLABORATOR", () => {
    const tid = asTenantId("550e8400-e29b-41d4-a716-446655440000");
    const uid = asUserId("550e8400-e29b-41d4-a716-446655440001");
    assert.ok(isOk(tid) && isOk(uid));

    const owner: AuthenticatedSocioUser = {
      id: uid.value,
      socioId: tid.value,
      name: "Dueño",
      email: "dueno@alfa",
      role: "SOCIO_OWNER",
      active: true,
      mustChangePassword: false,
      permissions: [],
    };
    assert.equal(ModulePermissionPolicy.canAccess(owner, "COMUN", "profits", "write"), true);
    assert.equal(ModulePermissionPolicy.canAccess(owner, "PROPIO", "branding", "write"), true);

    const collab: AuthenticatedSocioUser = {
      ...owner,
      role: "SOCIO_COLLABORATOR",
      permissions: [{ areaTipo: "COMUN", modulo: "sales", puedeLeer: true, puedeEscribir: true }],
    };
    assert.equal(ModulePermissionPolicy.canAccess(collab, "COMUN", "sales", "write"), true);
    assert.equal(ModulePermissionPolicy.canAccess(collab, "COMUN", "profits", "read"), false);
    assert.equal(ModulePermissionPolicy.canAccess(collab, "COMUN", "branding", "write"), false);
  });

  it("public/sw.js impone Network-Only en /api/*, fallback /offline y PURGE_CACHES (MQ-14, RNF-029)", async () => {
    const sw = await readFile(path.resolve(process.cwd(), "public/sw.js"), "utf8");
    assert.ok(sw.includes('url.pathname.startsWith("/api/")'));
    assert.ok(sw.includes("PURGE_CACHES"));
    assert.ok(sw.includes('const OFFLINE_URL = "/offline"'));
  });
});
