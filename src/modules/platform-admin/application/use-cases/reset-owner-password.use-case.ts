import {
  ok,
  type DomainError,
  type IClock,
  type IEventBus,
  type Result,
} from "../../../../shared-kernel";
import type {
  IIdGenerator,
  IPasswordHasher,
  ISocioLifecycleRepository,
} from "../../domain/ports/platform-admin.ports";

export interface ResetOwnerPasswordCommand {
  readonly socioId: string;
  readonly platformAdminId: string;
}

export interface ResetOwnerPasswordOutput {
  readonly ownerEmail: string;
  readonly temporaryPassword: string;
  readonly revokedSessions: number;
}

export class ResetOwnerPasswordUseCase {
  constructor(
    private readonly repo: ISocioLifecycleRepository,
    private readonly hasher: IPasswordHasher,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
    private readonly idGen: IIdGenerator,
  ) {}

  async execute(
    cmd: ResetOwnerPasswordCommand,
  ): Promise<Result<ResetOwnerPasswordOutput, DomainError>> {
    const temporaryPassword = this.hasher.generateTemporaryPassword(16);
    const newPasswordHash = await this.hasher.hash(temporaryPassword);

    const res = await this.repo.resetOwnerPasswordAtomically({
      socioId: cmd.socioId,
      platformAdminId: cmd.platformAdminId,
      eventId: this.idGen.nextUuid(),
      newPasswordHash,
    });
    if (!res.ok) return res;

    await this.eventBus.publish({
      eventName: "SocioOwnerPasswordReset",
      occurredAt: this.clock.nowIso(),
      socioId: cmd.socioId,
      payload: {
        ownerEmail: res.value.ownerEmail,
        revokedSessions: res.value.revokedSessions,
      },
    });

    return ok({
      ownerEmail: res.value.ownerEmail,
      temporaryPassword,
      revokedSessions: res.value.revokedSessions,
    });
  }
}
