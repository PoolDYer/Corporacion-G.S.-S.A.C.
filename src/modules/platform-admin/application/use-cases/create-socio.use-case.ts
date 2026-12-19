import {
  type DomainError,
  type IClock,
  type IEventBus,
  type Result,
  ok,
} from "../../../../shared-kernel";
import type { SocioSummary } from "../../domain/entities/socio";
import type {
  IIdGenerator,
  IPasswordHasher,
  ISocioLifecycleRepository,
} from "../../domain/ports/platform-admin.ports";
import { SocioProvisionerFactory } from "../../domain/services/socio-provisioner";

export interface CreateSocioCommand {
  readonly nombreComercial: string;
  readonly slug: string;
  readonly ownerName: string;
  readonly ownerEmail?: string;
  readonly maxColaboradores?: number | null;
  readonly platformAdminId: string;
  readonly baseDomain: string;
}

export interface CreateSocioOutput {
  readonly socio: SocioSummary;
  readonly temporaryPassword: string;
}

export class CreateSocioUseCase {
  private readonly factory: SocioProvisionerFactory;

  constructor(
    private readonly repo: ISocioLifecycleRepository,
    private readonly hasher: IPasswordHasher,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
    idGen: IIdGenerator,
  ) {
    this.factory = new SocioProvisionerFactory(idGen);
  }

  async execute(cmd: CreateSocioCommand): Promise<Result<CreateSocioOutput, DomainError>> {
    const temporaryPassword = this.hasher.generateTemporaryPassword(16);
    const passwordHash = await this.hasher.hash(temporaryPassword);

    const bundleResult = this.factory.build({
      nombreComercial: cmd.nombreComercial,
      slug: cmd.slug,
      ownerName: cmd.ownerName,
      ownerEmail: cmd.ownerEmail,
      baseDomain: cmd.baseDomain,
      ownerPasswordHash: passwordHash,
      platformAdminId: cmd.platformAdminId,
      maxColaboradores: cmd.maxColaboradores,
    });
    if (!bundleResult.ok) return bundleResult;

    const created = await this.repo.createProvisionedSocio(bundleResult.value);
    if (!created.ok) return created;

    await this.eventBus.publish({
      eventName: "SocioCreated",
      occurredAt: this.clock.nowIso(),
      socioId: created.value.id,
      payload: {
        slug: created.value.slug,
        primaryHost: created.value.primaryHost,
        platformAdminId: cmd.platformAdminId,
      },
    });

    return ok({ socio: created.value, temporaryPassword });
  }
}
