import {
  ForbiddenError,
  ValidationError,
  err,
  ok,
  type DomainError,
  type IClock,
  type Result,
} from "../../../../shared-kernel";
import type { PlatformAdminUser } from "../../domain/entities/socio";
import type {
  IPasswordHasher,
  IPlatformAdminAuthRepository,
} from "../../domain/ports/platform-admin.ports";

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 horas (RNF-004)

export interface PlatformAdminLoginCommand {
  readonly email: string;
  readonly password: string;
}

export interface PlatformAdminLoginOutput {
  readonly admin: PlatformAdminUser;
  readonly rawSessionToken: string;
  readonly expiresAtIso: string;
}

export class AuthenticatePlatformAdminUseCase {
  constructor(
    private readonly authRepo: IPlatformAdminAuthRepository,
    private readonly hasher: IPasswordHasher,
    private readonly clock: IClock,
  ) {}

  async execute(
    cmd: PlatformAdminLoginCommand,
  ): Promise<Result<PlatformAdminLoginOutput, DomainError>> {
    const email = cmd.email.trim().toLowerCase();
    if (!email || !cmd.password) {
      return err(new ValidationError("Ingrese correo y contraseña."));
    }

    const record = await this.authRepo.findByEmailWithHash(email);
    if (!record || !record.active) {
      return err(new ForbiddenError("Credenciales de administrador inválidas."));
    }

    const valid = await this.hasher.verify(cmd.password, record.passwordHash);
    if (!valid) {
      return err(new ForbiddenError("Credenciales de administrador inválidas."));
    }

    const { rawToken, tokenHash } = this.hasher.generateSessionToken();
    const expiresAtIso = new Date(this.clock.now().getTime() + SESSION_DURATION_MS).toISOString();

    await this.authRepo.createSession({
      tokenHash,
      platformAdminId: record.id,
      expiresAtIso,
    });

    return ok({
      admin: {
        id: record.id,
        name: record.name,
        email: record.email,
        active: record.active,
      },
      rawSessionToken: rawToken,
      expiresAtIso,
    });
  }
}
