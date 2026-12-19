import crypto from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_KEYLEN = 64;
const TEMP_PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";

export class ScryptPasswordHasher {
  async hash(plainPassword: string): Promise<string> {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = (await scryptAsync(plainPassword, salt, SCRYPT_KEYLEN)) as Buffer;
    return `scrypt:${salt}:${derived.toString("hex")}`;
  }

  async verify(plainPassword: string, storedHash: string): Promise<boolean> {
    const parts = storedHash.split(":");
    if (parts.length !== 3 || parts[0] !== "scrypt") return false;
    const [, salt, hexKey] = parts;
    if (!salt || !hexKey) return false;
    const derived = (await scryptAsync(plainPassword, salt, SCRYPT_KEYLEN)) as Buffer;
    const expected = Buffer.from(hexKey, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  generateTemporaryPassword(length = 16): string {
    const bytes = crypto.randomBytes(length);
    let result = "";
    for (let i = 0; i < length; i++) {
      result += TEMP_PASSWORD_ALPHABET[bytes[i]! % TEMP_PASSWORD_ALPHABET.length];
    }
    return result;
  }

  generateSessionToken(): { rawToken: string; tokenHash: string } {
    const rawToken = crypto.randomBytes(32).toString("base64url");
    return { rawToken, tokenHash: this.hashSessionToken(rawToken) };
  }

  hashSessionToken(rawToken: string): string {
    return crypto.createHash("sha256").update(rawToken).digest("hex");
  }
}
