import {
  ForbiddenError,
  ValidationError,
  err,
  ok,
  type DomainError,
  type Result,
  type TenantId,
  type UserId,
} from "../../../../shared-kernel";
import type {
  IIdentityPasswordHasher,
  ISocioAuthRepository,
} from "../../domain/ports/identity.ports";

export class ChangePasswordUseCase {
  constructor(
    private readonly authRepo: ISocioAuthRepository,
    private readonly hasher: IIdentityPasswordHasher,
  ) {}

  async execute(cmd: {
    readonly socioId: TenantId;
    readonly userId: UserId;
    readonly currentPassword: string;
    readonly newPassword: string;
    readonly keepTokenHash?: string;
  }): Promise<Result<void, DomainError>> {
    if (cmd.newPassword.length < 8) {
      return err(new ValidationError("La nueva contraseña debe tener al menos 8 caracteres."));
    }
    if (cmd.newPassword === cmd.currentPassword) {
      return err(new ValidationError("La nueva contraseña debe ser distinta a la actual."));
    }

    const user = await this.authRepo.findUserById(cmd.socioId, cmd.userId);
    if (!user || !user.active) {
      return err(new ForbiddenError("Usuario no autorizado."));
    }
    const matches = await this.hasher.verify(cmd.currentPassword, user.passwordHash);
    if (!matches) {
      return err(new ForbiddenError("La contraseña actual no es correcta."));
    }

    const newHash = await this.hasher.hash(cmd.newPassword);
    await this.authRepo.updatePasswordAndRevokeOtherSessions({
      socioId: cmd.socioId,
      userId: cmd.userId,
      newPasswordHash: newHash,
      keepTokenHash: cmd.keepTokenHash,
    });
    return ok(undefined);
  }
}
