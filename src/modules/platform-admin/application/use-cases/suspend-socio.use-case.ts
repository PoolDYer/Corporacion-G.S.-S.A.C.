import {
  ValidationError,
  err,
  ok,
  type DomainError,
  type IClock,
  type IEventBus,
  type Result,
} from "../../../../shared-kernel";
import type { SocioSummary } from "../../domain/entities/socio";
import type {
  IIdGenerator,
  ISocioLifecycleRepository,
} from "../../domain/ports/platform-admin.ports";

export interface SuspendSocioCommand {
  readonly socioId: string;
  readonly platformAdminId: string;
  readonly motivo: string;
}

export interface SuspendSocioOutput {
  readonly socio: SocioSummary;
  readonly revokedSessions: number;
}

export class SuspendSocioUseCase {
  constructor(
    private readonly repo: ISocioLifecycleRepository,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
    private readonly idGen: IIdGenerator,
  ) {}

  async execute(cmd: SuspendSocioCommand): Promise<Result<SuspendSocioOutput, DomainError>> {
    const motivo = cmd.motivo.trim();
    if (motivo.length < 3 || motivo.length > 300) {
      return err(new ValidationError("Debe ingresar un motivo de suspensión (3 a 300 caracteres)."));
    }

    const res = await this.repo.suspendSocioAtomically({
      socioId: cmd.socioId,
      platformAdminId: cmd.platformAdminId,
      eventId: this.idGen.nextUuid(),
      motivo,
    });
    if (!res.ok) return res;

    await this.eventBus.publish({
      eventName: "SocioSuspended",
      occurredAt: this.clock.nowIso(),
      socioId: res.value.socio.id,
      payload: {
        slug: res.value.socio.slug,
        motivo,
        revokedSessions: res.value.revokedSessions,
      },
    });

    return ok(res.value);
  }
}
