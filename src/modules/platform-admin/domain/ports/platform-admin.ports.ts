import type { ConflictError, NotFoundError, Result } from "../../../../shared-kernel";
import type {
  PlatformAdminUser,
  ProvisionSocioBundle,
  SocioEventRecord,
  SocioSummary,
} from "../entities/socio";

export interface IIdGenerator {
  nextUuid(): string;
}

export interface IPasswordHasher {
  hash(plainPassword: string): Promise<string>;
  verify(plainPassword: string, storedHash: string): Promise<boolean>;
  generateTemporaryPassword(length?: number): string;
  generateSessionToken(): { rawToken: string; tokenHash: string };
  hashSessionToken(rawToken: string): string;
}

/**
 * Puerto segregado (ISP): exclusivamente ciclo de vida de socios.
 * Jamás expone consultas de ventas, stock, gastos, caja ni presupuestos.
 */
export interface ISocioLifecycleRepository {
  createProvisionedSocio(bundle: ProvisionSocioBundle): Promise<Result<SocioSummary, ConflictError>>;
  listSocios(): Promise<readonly SocioSummary[]>;
  findSocioById(socioId: string): Promise<SocioSummary | null>;
  listSocioEvents(socioId: string): Promise<readonly SocioEventRecord[]>;
  suspendSocioAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly motivo: string;
  }): Promise<Result<{ readonly socio: SocioSummary; readonly revokedSessions: number }, NotFoundError>>;
  reactivateSocioAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly motivo: string;
  }): Promise<Result<SocioSummary, NotFoundError>>;
  resetOwnerPasswordAtomically(input: {
    readonly socioId: string;
    readonly platformAdminId: string;
    readonly eventId: string;
    readonly newPasswordHash: string;
  }): Promise<Result<{ readonly ownerEmail: string; readonly revokedSessions: number }, NotFoundError>>;
}

export interface IPlatformAdminAuthRepository {
  findByEmailWithHash(
    email: string,
  ): Promise<(PlatformAdminUser & { readonly passwordHash: string }) | null>;
  createSession(input: {
    readonly tokenHash: string;
    readonly platformAdminId: string;
    readonly expiresAtIso: string;
  }): Promise<void>;
  findSessionAdmin(tokenHash: string): Promise<PlatformAdminUser | null>;
  revokeSession(tokenHash: string): Promise<void>;
  checkDbHealth(): Promise<{ readonly dbOk: boolean; readonly totalSocios: number; readonly activeSocios: number }>;
}
