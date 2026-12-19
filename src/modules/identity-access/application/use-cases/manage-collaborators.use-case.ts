import {
  ConflictError,
  ForbiddenError,
  ValidationError,
  asUserId,
  err,
  ok,
  type DomainError,
  type Result,
  type TenantId,
  type UserId,
} from "../../../../shared-kernel";
import type {
  AuthenticatedSocioUser,
  ModulePermission,
} from "../../domain/entities/socio-user";
import type {
  IIdentityPasswordHasher,
  ISocioAuthRepository,
} from "../../domain/ports/identity.ports";

export class ManageCollaboratorsUseCase {
  constructor(
    private readonly authRepo: ISocioAuthRepository,
    private readonly hasher: IIdentityPasswordHasher,
    private readonly nextUuid: () => string,
  ) {}

  async create(cmd: {
    readonly actor: AuthenticatedSocioUser;
    readonly name: string;
    readonly email: string;
    readonly permissions: readonly ModulePermission[];
  }): Promise<Result<{ readonly user: AuthenticatedSocioUser; readonly temporaryPassword: string }, DomainError>> {
    if (cmd.actor.role !== "SOCIO_OWNER") {
      return err(new ForbiddenError("Solo el socio dueño puede crear colaboradores."));
    }
    const name = cmd.name.trim();
    const email = cmd.email.trim().toLowerCase();
    if (name.length < 2 || !email.includes("@")) {
      return err(new ValidationError("Nombre y correo interno válidos son obligatorios."));
    }

    const max = await this.authRepo.getMaxCollaborators(cmd.actor.socioId);
    if (max !== null) {
      const current = await this.authRepo.countActiveCollaborators(cmd.actor.socioId);
      if (current >= max) {
        return err(
          new ConflictError(`Se alcanzó el límite configurado de ${max} colaboradores para este socio.`),
        );
      }
    }

    const idRes = asUserId(this.nextUuid());
    if (!idRes.ok) return idRes;
    const temporaryPassword = this.hasher.generateTemporaryPassword(14);
    const passwordHash = await this.hasher.hash(temporaryPassword);

    const created = await this.authRepo.createCollaborator({
      id: idRes.value,
      socioId: cmd.actor.socioId,
      name,
      email,
      passwordHash,
      permissions: cmd.permissions,
    });
    if (!created.ok) return created;
    return ok({ user: created.value, temporaryPassword });
  }

  async updatePermissions(cmd: {
    readonly actor: AuthenticatedSocioUser;
    readonly targetUserId: UserId;
    readonly permissions: readonly ModulePermission[];
  }): Promise<Result<void, DomainError>> {
    if (cmd.actor.role !== "SOCIO_OWNER") {
      return err(new ForbiddenError("Solo el socio dueño puede editar permisos."));
    }
    return this.authRepo.updateCollaboratorPermissions({
      socioId: cmd.actor.socioId,
      userId: cmd.targetUserId,
      permissions: cmd.permissions,
    });
  }

  async list(socioId: TenantId): Promise<readonly AuthenticatedSocioUser[]> {
    return this.authRepo.listTeam(socioId);
  }
}
