import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createSocioAccessServices } from "../../../../composition/socio-platform.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";
import { validateBrandLogoAsset } from "../../../../modules/branding-domains/public-api";

type LogoSlot = "claro" | "oscuro" | "pwa";

function parseSlot(raw: string | null): LogoSlot {
  if (raw === "oscuro" || raw === "pwa") return raw;
  return "claro";
}

function getUploadsRoot(): string {
  const configured = process.env.UPLOADS_DIR?.trim() || ".work/uploads";
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "branding", action: "write" });
  if (!guard.ok) return guard.response;

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Envía el archivo como multipart/form-data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Selecciona un archivo de imagen (PNG, JPG, WebP o SVG)." }, { status: 400 });
  }

  const slot = parseSlot(typeof formData.get("slot") === "string" ? String(formData.get("slot")) : null);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateBrandLogoAsset(bytes);
  if (!validation.ok) return mapDomainError(validation.error);

  const socioDir = path.join(getUploadsRoot(), "logos", guard.tenant.socioId);
  await fs.mkdir(socioDir, { recursive: true });

  const filename = `${slot}-${crypto.randomUUID()}.${validation.value.format}`;
  const targetPath = path.join(socioDir, filename);
  await fs.writeFile(targetPath, bytes);

  const publicUrl = `/api/branding/logo/${guard.tenant.socioId}/${filename}`;
  const services = createSocioAccessServices();
  const current = await services.brandingRepo.getBranding(guard.tenant.socioId);
  if (!current) {
    return NextResponse.json({ error: "Configuración de marca no encontrada." }, { status: 404 });
  }

  const updated = await services.updateBranding.execute({
    socioId: guard.tenant.socioId,
    nombrePanel: current.nombrePanel,
    colorPrimario: current.colorPrimario,
    colorSecundario: current.colorSecundario,
    colorAcento: current.colorAcento,
    tipografia: current.tipografia,
    modo: current.modo,
    logoClaroUrl: slot === "claro" ? publicUrl : current.logoClaroUrl,
    logoOscuroUrl: slot === "oscuro" ? publicUrl : current.logoOscuroUrl,
    iconoPwaUrl: slot === "pwa" || (slot === "claro" && !current.iconoPwaUrl) ? publicUrl : current.iconoPwaUrl,
  });

  if (!updated.ok) return mapDomainError(updated.error);
  return NextResponse.json({
    url: publicUrl,
    slot,
    format: validation.value.format,
    brand: updated.value.brand,
  });
}

export async function DELETE(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ modulo: "branding", action: "write" });
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const slot = parseSlot(searchParams.get("slot"));

  const services = createSocioAccessServices();
  const current = await services.brandingRepo.getBranding(guard.tenant.socioId);
  if (!current) {
    return NextResponse.json({ error: "Configuración de marca no encontrada." }, { status: 404 });
  }

  const updated = await services.updateBranding.execute({
    socioId: guard.tenant.socioId,
    nombrePanel: current.nombrePanel,
    colorPrimario: current.colorPrimario,
    colorSecundario: current.colorSecundario,
    colorAcento: current.colorAcento,
    tipografia: current.tipografia,
    modo: current.modo,
    logoClaroUrl: slot === "claro" ? null : current.logoClaroUrl,
    logoOscuroUrl: slot === "oscuro" ? null : current.logoOscuroUrl,
    iconoPwaUrl: slot === "pwa" ? null : current.iconoPwaUrl,
  });

  if (!updated.ok) return mapDomainError(updated.error);
  return NextResponse.json({ brand: updated.value.brand });
}
