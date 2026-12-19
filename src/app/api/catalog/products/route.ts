import { NextResponse } from "next/server";
import { z } from "zod";
import { createCatalogCurrencyServices } from "../../../../composition/catalog-currency.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { asAreaId } from "../../../../shared-kernel";

const createProductSchema = z.object({
  areaId: z.string().uuid(),
  codigo: z.string().trim().min(1).max(32),
  nombre: z.string().trim().min(2).max(160),
  unidadMedida: z.string().trim().max(20).optional(),
  stockInicial: z.number().int().min(0).optional(),
  precioVenta: z.number().min(0),
  precioCompra: z.number().min(0).nullable().optional(),
  stockMinimo: z.number().int().min(0).optional(),
});

const adjustStockSchema = z.object({
  areaId: z.string().uuid(),
  productId: z.string().uuid(),
  expectedStock: z.number().int().min(0),
  newStock: z.number().int().min(0),
  motivo: z.string().trim().min(3).max(300),
});

function serializeProduct(p: {
  id: string;
  codigo: string;
  nombre: string;
  unidadMedida: string;
  stock: number;
  precioVentaPen: bigint;
  precioCompraPen: bigint | null;
  costoPromedioPen: bigint;
  stockMinimo: number;
  activo: boolean;
}) {
  return {
    ...p,
    precioVentaPen: p.precioVentaPen.toString(),
    precioCompraPen: p.precioCompraPen === null ? null : p.precioCompraPen.toString(),
    costoPromedioPen: p.costoPromedioPen.toString(),
  };
}

export async function GET(request: Request) {
  const guard = await requireSocioRequest({ modulo: "products", action: "read" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const rawAreaId = searchParams.get("areaId") ?? "";
  const aid = asAreaId(rawAreaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const services = createCatalogCurrencyServices();
  const { products, metrics } = await services.catalog.listProductsWithMetrics(
    guard.tenant.socioId,
    aid.value,
  );
  const alerts = await services.catalog.listActiveAlerts(guard.tenant.socioId, aid.value);

  return NextResponse.json({
    products: products.map(serializeProduct),
    alerts,
    metrics: {
      capitalTotalPen: metrics.capitalTotalPen.toString(),
      inversionTotalPen: metrics.inversionTotalPen.toString(),
      gananciaProyectadaTotalPen: metrics.gananciaProyectadaTotalPen.toString(),
      inversionParcial: metrics.inversionParcial,
    },
  });
}

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "products", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = createProductSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de producto inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const services = createCatalogCurrencyServices();
  const res = await services.catalog.createProduct({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    codigo: parsed.data.codigo,
    nombre: parsed.data.nombre,
    unidadMedida: parsed.data.unidadMedida,
    stockInicial: parsed.data.stockInicial,
    precioVenta: parsed.data.precioVenta,
    precioCompra: parsed.data.precioCompra,
    stockMinimo: parsed.data.stockMinimo,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json({ product: serializeProduct(res.value) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "products", action: "write" });
  if (!guard.ok) return guard.response;

  const parsed = adjustStockSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos de ajuste de stock inválidos." }, { status: 400 });
  }
  const aid = asAreaId(parsed.data.areaId);
  if (!aid.ok) return mapDomainError(aid.error);

  const services = createCatalogCurrencyServices();
  const res = await services.catalog.adjustStockOptimistic({
    socioId: guard.tenant.socioId,
    areaId: aid.value,
    productId: parsed.data.productId,
    expectedStock: parsed.data.expectedStock,
    newStock: parsed.data.newStock,
    motivo: parsed.data.motivo,
    usuarioId: guard.user.id,
  });
  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json({
    product: serializeProduct(res.value.product),
    adjustment: res.value.adjustment,
  });
}
