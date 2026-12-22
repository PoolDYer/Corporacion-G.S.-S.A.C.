import { NextResponse } from "next/server";
import { z } from "zod";
import { createCommerceServices } from "../../../../composition/commerce-common.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { MoneyCents, asAreaId } from "../../../../shared-kernel";

const openingSchema = z.object({
  action: z.literal("opening"),
  areaId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monto: z.number().min(0),
});

const handoffSchema = z.object({
  action: z.literal("handoff"),
  areaId: z.string().uuid(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  efectivo: z.number().min(0),
  yape: z.number().min(0),
  detalle: z.string().max(240).optional(),
  idempotencyKey: z.string().max(120).optional(),
});

const cashSchema = z.discriminatedUnion("action", [openingSchema, handoffSchema]);

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ areaTipo: "COMUN", modulo: "cash", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = cashSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de caja inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const services = createCommerceServices();
  if (parsed.data.action === "opening") {
    const m = MoneyCents.fromNonNegativeMajor(parsed.data.monto, "PEN");
    if (!m.ok) return mapDomainError(m.error);
    const res = await services.commerce.recordCashOpening({
      socioId: guard.tenant.socioId,
      areaId: aid.value,
      fecha: parsed.data.fecha,
      montoPen: m.value.cents,
      usuarioId: guard.user.id,
    });
    if (!res.ok) return mapDomainError(res.error);
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const ef = MoneyCents.fromNonNegativeMajor(parsed.data.efectivo, "PEN");
  const yp = MoneyCents.fromNonNegativeMajor(parsed.data.yape, "PEN");
  if (!ef.ok) return mapDomainError(ef.error);
  if (!yp.ok) return mapDomainError(yp.error);

  const res = await services.commerce.recordCashHandoff({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    idempotencyKey: parsed.data.idempotencyKey,
    fecha: parsed.data.fecha,
    efectivoPen: ef.value.cents,
    yapePen: yp.value.cents,
    detalle: parsed.data.detalle,
    usuarioId: guard.user.id,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json(
    {
      handoffId: res.value.handoffId,
      efectivoDisponibleDespues: res.value.efectivoDisponibleDespues.toString(),
      yapeDisponibleDespues: res.value.yapeDisponibleDespues.toString(),
    },
    { status: 201 },
  );
}
