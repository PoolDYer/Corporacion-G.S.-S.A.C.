import { ValidationError } from "../errors";
import { err, ok, type Result } from "../result";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TenantId = string & { readonly __brand: "TenantId" };
export type AreaId = string & { readonly __brand: "AreaId" };
export type UserId = string & { readonly __brand: "UserId" };

function parseUuid<T extends string>(value: string, label: string): Result<T, ValidationError> {
  const trimmed = value.trim().toLowerCase();
  if (!UUID_REGEX.test(trimmed)) {
    return err(new ValidationError(`${label} debe ser un UUID válido.`));
  }
  return ok(trimmed as T);
}

export function asTenantId(value: string): Result<TenantId, ValidationError> {
  return parseUuid<TenantId>(value, "socio_id");
}

export function asAreaId(value: string): Result<AreaId, ValidationError> {
  return parseUuid<AreaId>(value, "area_id");
}

export function asUserId(value: string): Result<UserId, ValidationError> {
  return parseUuid<UserId>(value, "usuario_id");
}
