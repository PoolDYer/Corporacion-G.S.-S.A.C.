import crypto from "node:crypto";
import type { IIdGenerator } from "../../domain/ports/platform-admin.ports";

export class CryptoIdGenerator implements IIdGenerator {
  nextUuid(): string {
    return crypto.randomUUID();
  }
}
