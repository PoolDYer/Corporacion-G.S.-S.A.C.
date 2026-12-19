import type {
  ConflictError,
  NotFoundError,
  Result,
  TenantId,
  UserId,
} from "../../../../shared-kernel";
import type {
  AuthenticatedSocioUser,
  ModulePermission,
  StoredSocioUser,
} from "../entities/socio-user";

export interface IIdentityPasswordHasher {
  hash(plainPassword: string): Promise<string>;
  verify(plainPassword: string, storedHash: string): Promise<boolean>;
  generateTemporaryPassword(length?: number): string;
  generateSessionToken(): { rawToken: string; tokenHash: string };
  hashSessionToken(rawToken: string): string;
}

export interface IRateLimiter {
  checkAndIncrement(key: string, now: Date): Promise<{
    readonly allowed: boolean;
    readonly retryAfterSeconds: number;
  }>;
  reset(key: string): Promise<void>;
}

export interface ISocioAuthRepository {
  findUserByEmail(socioId: TenantId, email: string): Promise<StoredSocioUser | null>;
  findUserById(socioId: TenantId, userId: UserId): Promise<StoredSocioUser | null>;
  createSession(input: {
    readonly socioId: TenantId;
    readonly userId: UserId;
    readonly tokenHash: string;
    readonly expiresAtIso: string;
  }): Promise<void>;
  findSessionUser(
    socioId: TenantId,
    tokenHash: string,
  ): Promise<AuthenticatedSocioUser | null>;
  revokeSession(socioId: TenantId, tokenHash: string): Promise<void>;
  updatePasswordAndRevokeOtherSessions(input: {
    readonly socioId: TenantId;
    readonly userId: UserId;
    readonly newPasswordHash: string;
    readonly keepTokenHash?: string;
  }): Promise<void>;
  countActiveCollaborators(socioId: TenantId): Promise<number>;
  getMaxCollaborators(socioId: TenantId): Promise<number | null>;
  createCollaborator(input: {
    readonly id: UserId;
    readonly socioId: TenantId;
    readonly name: string;
    readonly email: string;
    readonly passwordHash: string;
    readonly permissions: readonly ModulePermission[];
  }): Promise<Result<AuthenticatedSocioUser, ConflictError>>;
  updateCollaboratorPermissions(input: {
    readonly socioId: TenantId;
    readonly userId: UserId;
    readonly permissions: readonly ModulePermission[];
  }): Promise<Result<void, NotFoundError>>;
  listTeam(socioId: TenantId): Promise<readonly AuthenticatedSocioUser[]>;
}
