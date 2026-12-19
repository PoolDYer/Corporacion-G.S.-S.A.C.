import {
  DomainError,
  ForbiddenError,
  SocioSuspendedError,
  ValidationError,
  err,
  ok,
  type IClock,
  type Result,
  type TenantId,
} from "../../../../shared-kernel";
import type { AuthenticatedSocioUser } from "../../domain/entities/socio-user";
import { SOCIO_SESSION_DURATION_MS } from "../../domain/policies/module-permission.policy";
import type {
  IIdentityPasswordHasher,
  IRateLimiter,
  ISocioAuthRepository,
} from "../../domain/ports/identity.ports";

export interface LoginSocioUserCommand {
  readonly socioId: TenantId;
  readonly socioSlug: string;
  readonly socioStatus: "ACTIVO" | "SUSPENDIDO";
  readonly email: string;
  readonly password: string;
  readonly clientIp?: string;
}

export interface LoginSocioUserOutput {
  readonly user: AuthenticatedSocioUser;
  readonly rawSessionToken: string;
  readonly expiresAtIso: string;
}

export class LoginSocioUserUseCase {
  constructor(
    private readonly authRepo: ISocioAuthRepository,
    private readonly hasher: IIdentityPasswordHasher,
    private readonly rateLimiter: IRateLimiter,
    private readonly clock: IClock,
  ) {}

  async execute(cmd: LoginSocioUserCommand): Promise<Result<LoginSocioUserOutput, DomainError>> {
    if (cmd.socioStatus === "SUSPENDIDO") {
      return err(new SocioSuspendedError(cmd.socioSlug));
    }

    const email = cmd.email.trim().toLowerCase();
    if (!email || !cmd.password) {
      return err(new ValidationError("Ingrese correo y contraseña."));
    }

    const rateKey = `socio:${cmd.socioId}:${email}:${cmd.clientIp ?? "local"}`;
    const limit = await this.rateLimiter.checkAndIncrement(rateKey, this.clock.now());
    if (!limit.allowed) {
      return err(
        new DomainError(
          "FORBIDDEN_ERROR",
          `Demasiados intentos fallidos. Intente nuevamente en ${limit.retryAfterSeconds} segundos.`,
          429,
          { retryAfterSeconds: limit.retryAfterSeconds },
        ),
      );
    }

    const user = await this.authRepo.findUserByEmail(cmd.socioId, email);
    if (!user || !user.active) {
      return err(new ForbiddenError("Credenciales inválidas para este espacio."));
    }

    const valid = await this.hasher.verify(cmd.password, user.passwordHash);
    if (!valid) {
      return err(new ForbiddenError("Credenciales inválidas para este espacio."));
    }

    await this.rateLimiter.reset(rateKey);

    const { rawToken, tokenHash } = this.hasher.generateSessionToken();
    const expiresAtIso = new Date(
      this.clock.now().getTime() + SOCIO_SESSION_DURATION_MS,
    ).toISOString();

    await this.authRepo.createSession({
      socioId: cmd.socioId,
      userId: user.id,
      tokenHash,
      expiresAtIso,
    });

    const { passwordHash: _ignored, ...safeUser } = user;
    void _ignored;
    return ok({
      user: safeUser,
      rawSessionToken: rawToken,
      expiresAtIso,
    });
  }
}
