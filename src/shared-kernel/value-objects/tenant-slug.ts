import { ValidationError } from "../errors";
import { err, ok, type Result } from "../result";

const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/;

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "cdn",
  "mail",
  "platform",
  "root",
  "static",
  "status",
  "support",
  "system",
  "www",
]);

export class TenantSlug {
  private constructor(public readonly value: string) {}

  static create(input: string): Result<TenantSlug, ValidationError> {
    const normalized = input.trim().toLowerCase();
    if (!SLUG_REGEX.test(normalized)) {
      return err(
        new ValidationError(
          `Slug inválido: "${input}". Use 3 a 50 caracteres en minúsculas, números o guiones sin empezar ni terminar en guion.`,
        ),
      );
    }
    if (normalized.includes("--")) {
      return err(new ValidationError("El slug no puede contener guiones consecutivos (--)."));
    }
    if (RESERVED_SLUGS.has(normalized)) {
      return err(new ValidationError(`El slug "${normalized}" está reservado por la plataforma.`));
    }
    return ok(new TenantSlug(normalized));
  }
}
