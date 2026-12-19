import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { KardexCostService } from "../../../src/modules/generic-business/public-api";
import {
  BrandedPdfHtmlExporter,
  BudgetThresholdService,
  SpreadsheetReportExporter,
  escapeSpreadsheetFormula,
} from "../../../src/modules/budgets-analytics/public-api";
import { AesGcmTokenCipher } from "../../../src/modules/budgets-analytics/infrastructure/aes-gcm-cipher";
import { asTenantId, isOk } from "../../../src/shared-kernel";

describe("Kárdex CPP, Presupuestos 80/100 %, Formula Injection y AES-256-GCM (RN-029, RN-030, RNF-008, RNF-009)", () => {
  it("calcula Costo Promedio Ponderado exacto: 10@20 + 10@30 = 20@25 (RN-029)", () => {
    const res = KardexCostService.computeWeightedAverageCost({
      currentStock: 10,
      currentAvgCostPen: 2000n,
      incomingQty: 10,
      incomingUnitCostPen: 3000n,
    });
    assert.ok(isOk(res));
    assert.equal(res.value.newStock, 20);
    assert.equal(res.value.newAvgCostPen, 2500n);
  });

  it("evalúa umbrales de presupuesto OK (<80 %), WARNING_80 (80–99.99 %) y EXCEEDED_100 (≥100 %)", () => {
    assert.equal(BudgetThresholdService.evaluate(100000n, 79000n).nivel, "OK");
    assert.equal(BudgetThresholdService.evaluate(100000n, 80000n).nivel, "WARNING_80");
    assert.equal(BudgetThresholdService.evaluate(100000n, 100000n).nivel, "EXCEEDED_100");
    assert.equal(BudgetThresholdService.evaluate(100000n, 125000n).porcentaje, 125);
  });

  it("neutraliza CSV/Excel Formula Injection (=, +, -, @) y aplica marca del socio en PDF/HTML (RNF-009)", () => {
    assert.equal(escapeSpreadsheetFormula("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
    assert.equal(escapeSpreadsheetFormula("+SUM(A1:A5)"), `"'+SUM(A1:A5)"`);
    assert.equal(escapeSpreadsheetFormula("@malicioso"), `"'@malicioso"`);

    const tid = asTenantId("550e8400-e29b-41d4-a716-446655440000");
    assert.ok(isOk(tid));
    const branding = {
      socioId: tid.value,
      nombrePanel: "=Ferretería <Segura>",
      logoClaroUrl: null,
      logoOscuroUrl: null,
      iconoPwaUrl: null,
      colorPrimario: "#047857",
      colorSecundario: "#064e3b",
      colorAcento: "#0f766e",
      tipografia: "Inter",
      modo: "light" as const,
    };
    const report = {
      from: "2026-12-01",
      to: "2026-12-31",
      displayCurrency: "PEN" as const,
      exchangeRateUsed: 1,
      negocioComun: { nombre: "Común", ingresosPen: 500000n, gastosPen: 100000n, gananciaNetaPen: 250000n, pendienteCostos: false },
      negocioPropio: { nombre: "Propio", ingresosPen: 300000n, gastosPen: 120000n, gananciaNetaPen: 180000n, valorInventarioPen: 80000n },
      consolidado: { ingresosTotalesPen: 800000n, gastosTotalesPen: 220000n, gananciaConsolidadaPen: 430000n },
    };

    const csv = new SpreadsheetReportExporter().export(report, branding);
    assert.ok(csv.content.includes(`"'=Ferretería <Segura>"`));

    const html = new BrandedPdfHtmlExporter().export(report, branding);
    assert.ok(html.content.includes("#047857"));
    assert.ok(html.content.includes("&lt;Segura&gt;"));
    assert.ok(html.content.includes("S/ 4,300.00"));
  });

  it("AesGcmTokenCipher cifra y descifra refresh tokens de Google Sheets con integridad autenticada (RNF-008)", () => {
    const key = crypto.randomBytes(32).toString("base64");
    const cipher = new AesGcmTokenCipher(key);
    const enc = cipher.encrypt("1//0g-refresh-token-privado-socio");
    assert.notEqual(enc, "1//0g-refresh-token-privado-socio");
    assert.equal(cipher.decrypt(enc), "1//0g-refresh-token-privado-socio");

    // Manipulación del ciphertext falla autenticación GCM
    assert.throws(() => cipher.decrypt(`${enc}tampered`));
  });
});
