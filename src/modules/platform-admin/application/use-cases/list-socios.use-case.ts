import type { SocioEventRecord, SocioSummary } from "../../domain/entities/socio";
import type { ISocioLifecycleRepository } from "../../domain/ports/platform-admin.ports";

export class ListSociosUseCase {
  constructor(private readonly repo: ISocioLifecycleRepository) {}

  async execute(): Promise<readonly SocioSummary[]> {
    return this.repo.listSocios();
  }

  async listEvents(socioId: string): Promise<readonly SocioEventRecord[]> {
    return this.repo.listSocioEvents(socioId);
  }
}
