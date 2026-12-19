import { ValidationError } from "../errors";
import { err, ok, type Result } from "../result";

const HOST_REGEX =
  /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export class DomainHost {
  private constructor(public readonly value: string) {}

  static create(input: string): Result<DomainHost, ValidationError> {
    const normalized = input.trim().toLowerCase().replace(/\.$/, "");
    if (!HOST_REGEX.test(normalized)) {
      return err(
        new ValidationError(
          `Dominio inválido: "${input}". Ingrese solo el hostname (ej. panel.miempresa.com) sin https:// ni puerto.`,
        ),
      );
    }
    return ok(new DomainHost(normalized));
  }
}
