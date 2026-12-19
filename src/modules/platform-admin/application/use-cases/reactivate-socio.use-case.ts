import {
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

export interface ReactivateSocioCommand {
  readonly socioId: string;
  readonly platformAdminId: string;
  readonly motivo?: string;
}

export class ReactivateSocioUseCase {
  constructor(
    private readonly repo: ISocioLifecycleRepository,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
    private readonly idGen: IIdGenerator,
  ) {}

  async execute(cmd: ReactivateSocioCommand): Promise<Result<SocioSummary, DomainError>> {
    const motivo = (cmd.motivo?.trim() || "Reactivación autorizada por el administrador de plataforma").slice(0, 300);

    const res = await this.repo.reactivateSocioAtomically({
      socioId: cmd.socioId,
      platformAdminId: cmd.platformAdminId,
      eventId: this.idGen.nextUuid(),
      motivo,
    });
    if (!res.ok) return res;

    await this.eventBus.publish({
      eventName: "SocioReactivated",
      occurredAt: this.clock.nowIso(),
      socioId: res.value.id,
      payload: {
        slug: res.value.slug,
        motivo,
      },
    });

    return ok(res.value);
  }
}
