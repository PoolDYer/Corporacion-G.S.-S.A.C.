import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DomainHost,
  HexColor,
  InterestBps,
  StockQuantity,
  TenantSlug,
  asAreaId,
  asTenantId,
  asUserId,
  isErr,
  isOk,
} from "../../../src/shared-kernel";

describe("Value Objects de Identidad, Marca y Stock (MQ-13)", () => {
  it("HexColor valida formato #RRGGBB y calcula contraste WCAG AA", () => {
    const primary = HexColor.create("#1D4ED8");
    const white = HexColor.create("#ffffff");
    const paleYellow = HexColor.create("#fef08a");
    assert.ok(isOk(primary) && isOk(white) && isOk(paleYellow));

    assert.equal(primary.value.value, "#1d4ed8");
    assert.ok(primary.value.meetsWcagAANormalText(white.value));
    assert.equal(paleYellow.value.meetsWcagAANormalText(white.value), false);
    assert.equal(primary.value.pickReadableForeground().value, "#ffffff");
    assert.equal(paleYellow.value.pickReadableForeground().value, "#0f172a");
    assert.ok(isErr(HexColor.create("red")));
    assert.ok(isErr(HexColor.create("#fff")));
  });

  it("TenantSlug normaliza, bloquea reservados y rechaza guiones dobles", () => {
    const valid = TenantSlug.create("  Socio-Norte01 ");
    assert.ok(isOk(valid));
    assert.equal(valid.value.value, "socio-norte01");

    assert.ok(isErr(TenantSlug.create("admin")));
    assert.ok(isErr(TenantSlug.create("api")));
    assert.ok(isErr(TenantSlug.create("www")));
    assert.ok(isErr(TenantSlug.create("ab")));
    assert.ok(isErr(TenantSlug.create("-invalido")));
    assert.ok(isErr(TenantSlug.create("mal--slug")));
  });

  it("DomainHost acepta dominios RFC 1123 y rechaza URLs con esquema o puerto", () => {
    const valid = DomainHost.create(" Panel.MiEmpresa.COM. ");
    assert.ok(isOk(valid));
    assert.equal(valid.value.value, "panel.miempresa.com");

    assert.ok(isErr(DomainHost.create("https://panel.miempresa.com")));
    assert.ok(isErr(DomainHost.create("localhost")));
    assert.ok(isErr(DomainHost.create("panel.miempresa.com:3000")));
  });

  it("StockQuantity impide stock negativo y respeta límite máximo", () => {
    const s = StockQuantity.create(10);
    assert.ok(isOk(s));
    const added = s.value.add(5);
    assert.ok(isOk(added));
    assert.equal(added.value.value, 15);
    const sub = added.value.subtract(15);
    assert.ok(isOk(sub));
    assert.equal(sub.value.value, 0);

    assert.ok(isErr(sub.value.subtract(1)));
    assert.ok(isErr(StockQuantity.create(-1)));
    assert.ok(isErr(StockQuantity.create(1.5)));
  });

  it("InterestBps valida rangos 0..10000 y UUIDs tipados rechazan basura", () => {
    assert.ok(isOk(InterestBps.create(0)));
    assert.ok(isOk(InterestBps.create(10000)));
    assert.ok(isErr(InterestBps.create(-1)));
    assert.ok(isErr(InterestBps.create(10001)));

    const uuid = "550e8400-e29b-41d4-a716-446655440000";
    assert.ok(isOk(asTenantId(uuid)));
    assert.ok(isOk(asAreaId(uuid)));
    assert.ok(isOk(asUserId(uuid)));
    assert.ok(isErr(asTenantId("not-a-uuid")));
  });
});
