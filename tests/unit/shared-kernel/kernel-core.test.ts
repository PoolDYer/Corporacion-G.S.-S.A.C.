import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CashLimitExceededError,
  InProcessEventBus,
  InsufficientStockError,
  LimaClock,
  SocioSuspendedError,
  err,
  flatMapResult,
  mapResult,
  ok,
} from "../../../src/shared-kernel";

describe("EventBus, LimaClock, Result y DomainErrors", () => {
  it("LimaClock calcula semanas lunes–domingo y mes calendario exacto (RN-002, RN-003)", () => {
    // 2026-12-20 es domingo -> semana debe ser lunes 14 a domingo 20
    assert.deepEqual(LimaClock.weekRangeMonToSun("2026-12-20"), {
      from: "2026-12-14",
      to: "2026-12-20",
    });
    // 2026-12-14 es lunes -> lunes 14 a domingo 20
    assert.deepEqual(LimaClock.weekRangeMonToSun("2026-12-14"), {
      from: "2026-12-14",
      to: "2026-12-20",
    });
    // Febrero año bisiesto 2028
    assert.deepEqual(LimaClock.monthRange("2028-02-10"), {
      from: "2028-02-01",
      to: "2028-02-29",
    });
    assert.equal(LimaClock.yearMonth("2026-12-19"), "2026-12");

    // 2026-12-20T02:30:00Z en Lima (UTC-5) sigue siendo 2026-12-19 21:30
    const clock = new LimaClock(() => new Date("2026-12-20T02:30:00.000Z"));
    assert.equal(clock.todayLimaIso(), "2026-12-19");
  });

  it("InProcessEventBus entrega eventos en orden y permite desuscribirse", async () => {
    const bus = new InProcessEventBus();
    const received: string[] = [];

    const unsub = bus.subscribe<{ reason: string }>("SocioSuspended", (e) => {
      received.push(`h1:${e.socioId}:${e.payload.reason}`);
    });
    bus.subscribe<{ reason: string }>("SocioSuspended", (e) => {
      received.push(`h2:${e.payload.reason}`);
    });

    await bus.publish({
      eventName: "SocioSuspended",
      occurredAt: "2026-12-19T15:00:00Z",
      socioId: "s-1",
      payload: { reason: "Falta de pago VPS" },
    });
    unsub();
    await bus.publish({
      eventName: "SocioSuspended",
      occurredAt: "2026-12-19T15:05:00Z",
      socioId: "s-1",
      payload: { reason: "Segunda prueba" },
    });

    assert.deepEqual(received, [
      "h1:s-1:Falta de pago VPS",
      "h2:Falta de pago VPS",
      "h2:Segunda prueba",
    ]);
  });

  it("Result helpers (map / flatMap) y DomainErrors exponen códigos HTTP consistentes", () => {
    const doubled = mapResult(ok(21), (n) => n * 2);
    assert.deepEqual(doubled, { ok: true, value: 42 });

    const chained = flatMapResult(err("boom"), () => ok(1));
    assert.deepEqual(chained, { ok: false, error: "boom" });

    assert.equal(new SocioSuspendedError("alfa").httpStatus, 403);
    assert.equal(new InsufficientStockError("P001", 2, 5).httpStatus, 409);
    assert.equal(new CashLimitExceededError("YAPE", 1000n, 2000n).httpStatus, 422);
  });
});
