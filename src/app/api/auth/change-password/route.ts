import { NextResponse } from "next/server";
import { z } from "zod";
import { createSocioAccessServices } from "../../../../composition/socio-platform.factory";
import {
  mapDomainError,
  requireSocioRequest,
  verifyCsrfOrigin,
} from "../../../../infrastructure/http/socio-guard";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, "La nueva contraseña debe tener al menos 8 caracteres."),
});

export async function POST(request: Request) {
  const csrf = verifyCsrfOrigin(request);
  if (csrf) return csrf;

  const guard = await requireSocioRequest({ allowPasswordChange: true });
  if (!guard.ok) return guard.response;

  const parsed = changePasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos de contraseña inválidos." },
      { status: 400 },
    );
  }

  const services = createSocioAccessServices();
  const res = await services.changePassword.execute({
    socioId: guard.tenant.socioId,
    userId: guard.user.id,
    currentPassword: parsed.data.currentPassword,
    newPassword: parsed.data.newPassword,
    keepTokenHash: guard.tokenHash,
  });

  if (!res.ok) return mapDomainError(res.error);
  return NextResponse.json({ ok: true });
}
