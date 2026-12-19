import crypto from "node:crypto";

/**
 * Cifrado autenticado AES-256-GCM para refresh tokens de Google Sheets por socio (RNF-008).
 */
export class AesGcmTokenCipher {
  private readonly key: Buffer;

  constructor(base64Key32Bytes: string) {
    const buf = Buffer.from(base64Key32Bytes, "base64");
    if (buf.length !== 32) {
      throw new Error("GOOGLE_TOKEN_ENCRYPTION_KEY debe ser una clave base64 exacta de 32 bytes.");
    }
    this.key = buf;
  }

  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
  }

  decrypt(payload: string): string {
    const [ivB64, tagB64, dataB64] = payload.split(".");
    if (!ivB64 || !tagB64 || !dataB64) throw new Error("Token cifrado malformado.");
    const decipher = crypto.createDecipheriv("aes-256-gcm", this.key, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  }
}
