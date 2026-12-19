import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CurrencyMismatchError,
  InterestBps,
  MoneyCents,
  isErr,
  isOk,
} from "../../../src/shared-kernel";

describe("MoneyCents — aritmética exacta en céntimos enteros (RN-001, MQ-06)", () => {
  it("evita errores clásicos de punto flotante (0.1 + 0.2 === 0.30)", () => {
    const a = MoneyCents.fromMajor(0.1, "PEN");
    const b = MoneyCents.fromMajor(0.2, "PEN");
    assert.ok(isOk(a) && isOk(b));
    const sum = a.value.add(b.value);
    assert.ok(isOk(sum));
    assert.equal(sum.value.cents, 30n);
    assert.equal(sum.value.format(), "S/ 0.30");
  });

  it("rechaza sumar o restar monedas distintas (PEN vs USD)", () => {
    const pen = MoneyCents.fromCents(1000n, "PEN");
    const usd = MoneyCents.fromCents(1000n, "USD");
    const res = pen.add(usd);
    assert.ok(isErr(res));
    assert.ok(res.error instanceof CurrencyMismatchError);
    assert.equal(res.error.httpStatus, 422);
  });

  it("aplica interés de crédito 2 % (200 bps): S/ 200.00 -> S/ 204.00 (RN-021)", () => {
    const order = MoneyCents.fromMajor(200, "PEN");
    assert.ok(isOk(order));
    const financed = order.value.applyInterestBps(InterestBps.defaultCommonBusiness());
    assert.equal(financed.cents, 20400n);
    assert.equal(financed.format(), "S/ 204.00");
  });

  it("permite tasa personalizada por socio (ej. 3.5 % -> 350 bps) sin afectar default", () => {
    const customBps = InterestBps.fromPercent(3.5);
    const order = MoneyCents.fromMajor(1000, "PEN");
    assert.ok(isOk(customBps) && isOk(order));
    const financed = order.value.applyInterestBps(customBps.value);
    assert.equal(financed.cents, 103500n);
    assert.equal(InterestBps.defaultCommonBusiness().value, 200);
  });

  it("convierte USD a PEN congelado con tipo de cambio exacto (RN-030)", () => {
    const usd = MoneyCents.fromMajor(100, "USD");
    assert.ok(isOk(usd));
    const pen = usd.value.convertToPen(3.754);
    assert.ok(isOk(pen));
    assert.equal(pen.value.currency, "PEN");
    assert.equal(pen.value.cents, 37540n);
    assert.equal(pen.value.format(), "S/ 375.40");
  });

  it("rechaza montos negativos en fromNonNegativeMajor y tipo de cambio <= 0", () => {
    assert.ok(isErr(MoneyCents.fromNonNegativeMajor(-1, "PEN")));
    assert.ok(isErr(MoneyCents.fromMajor(Number.NaN, "PEN")));
    const usd = MoneyCents.fromCents(500n, "USD");
    assert.ok(isErr(usd.convertToPen(0)));
    assert.ok(isErr(usd.convertToPen(-3.7)));
  });

  it("formatea importes grandes y negativos con separador de miles", () => {
    assert.equal(MoneyCents.fromCents(123456789n, "PEN").format(), "S/ 1,234,567.89");
    assert.equal(MoneyCents.fromCents(-4550n, "USD").format(), "-US$ 45.50");
  });
});
