// Small cryptography helpers for password reset and two-factor authentication.
import crypto from "node:crypto";

// A long random token, safe to put in a link (used for password reset links).
export function randomToken() {
  return crypto.randomBytes(32).toString("hex");
}

// SHA-256 of a value. We store hashes of reset tokens and backup codes, never the values
// themselves, so someone who reads the database cannot use them.
// (bcrypt is not needed here: these values are long and random, so they can't be guessed.)
export function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

// Backup codes let a user log in if they lose their phone. Format: "a1b2-c3d4".
export function generateBackupCodes(count = 8) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    const hex = crypto.randomBytes(4).toString("hex");
    codes.push(`${hex.slice(0, 4)}-${hex.slice(4)}`);
  }
  return codes;
}

// Users may type a backup code with or without the dash, in upper or lower case.
export function normalizeBackupCode(code) {
  return code.trim().toLowerCase().replace(/[^0-9a-f]/g, "");
}

// The two-factor secret is encrypted in the database (AES-256-GCM), so a stolen copy of the
// database is not enough to generate codes. The key comes from ENCRYPTION_KEY, or from
// JWT_SECRET if ENCRYPTION_KEY is not set.
function encryptionKey() {
  const secret = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET;
  return crypto.createHash("sha256").update("chas-2fa:" + secret).digest();
}

// Returns "iv:tag:ciphertext", all in hex.
export function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv.toString("hex"), cipher.getAuthTag().toString("hex"), encrypted.toString("hex")].join(":");
}

export function decrypt(payload) {
  const [iv, tag, encrypted] = payload.split(":").map((part) => Buffer.from(part, "hex"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
