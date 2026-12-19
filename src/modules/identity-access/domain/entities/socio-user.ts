import type { TenantId, UserId } from "../../../../shared-kernel";

export type SocioRole = "SOCIO_OWNER" | "SOCIO_COLLABORATOR";
export type BusinessAreaType = "COMUN" | "PROPIO";

export type AppModuleKey =
  | "dashboard"
  | "products"
  | "sales"
  | "receipts"
  | "financing"
  | "expenses"
  | "cash"
  | "bank"
  | "profits"
  | "generic_movements"
  | "kardex"
  | "budgets"
  | "reports"
  | "branding"
  | "team";

export interface ModulePermission {
  readonly areaTipo: BusinessAreaType;
  readonly modulo: AppModuleKey;
  readonly puedeLeer: boolean;
  readonly puedeEscribir: boolean;
}

export interface AuthenticatedSocioUser {
  readonly id: UserId;
  readonly socioId: TenantId;
  readonly name: string;
  readonly email: string;
  readonly role: SocioRole;
  readonly active: boolean;
  readonly mustChangePassword: boolean;
  readonly permissions: readonly ModulePermission[];
}

export interface StoredSocioUser extends AuthenticatedSocioUser {
  readonly passwordHash: string;
}
