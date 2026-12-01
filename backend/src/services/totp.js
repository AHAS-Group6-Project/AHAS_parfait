// Time-based one-time passwords (TOTP, RFC 6238): the 6-digit codes shown by authenticator apps
// such as Google Authenticator or Microsoft Authenticator.
//
// How it works: the server and the app share a secret. Every 30 seconds, both compute
// HMAC-SHA1(secret, number of 30-second steps since 1970) and turn the result into 6 digits.
// If the code the user types matches the server's, the user has the app (the "second factor").
import crypto from "node:crypto";

const STEP_SECONDS = 30;
const DIGITS = 6;
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// Authenticator apps expect the secret written in base32 (letters A-Z and digits 2-7).
function base32Encode(buffer) {
  let bits = "";
  for (const byte of buffer) bits += byte.toString(2).padStart(8, "0");
  let output = "";
  for (let i = 0; i < bits.length; i += 5) {
    output += BASE32_ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  }
  return output;
}

function base32Decode(text) {
  let bits = "";
  for (const char of text.replace(/=+$/, "").toUpperCase()) {
    const value = BASE32_ALPHABET.indexOf(char);
    if (value === -1) throw new Error("Invalid base32 character");
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

// A new random secret: 20 bytes (160 bits), the size recommended by RFC 4226.
export function generateSecret() {
  return base32Encode(crypto.randomBytes(20));
}

// The current 30-second step number.
export function currentStep(now = Date.now()) {
  return Math.floor(now / 1000 / STEP_SECONDS);
}

// The 6-digit code for a secret at a given step.
export function generateCode(secret, step = currentStep()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest();

  // "Dynamic truncation" from RFC 4226: pick 4 bytes of the HMAC and keep the last 6 digits.
  const offset = hmac[hmac.length - 1] & 0x0f;
  const number = hmac.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 10 ** DIGITS).padStart(DIGITS, "0");
}

// Checks a code typed by the user. Accepts the previous and next step too, because the phone's
// clock may be a few seconds off. Returns the matching step (to stop the same code being used
// twice), or null if the code is wrong.
export function verifyCode(secret, code, now = Date.now()) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const step = currentStep(now);
  for (const candidate of [step - 1, step, step + 1]) {
    const expected = generateCode(secret, candidate);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(code))) return candidate;
  }
  return null;
}

// The link encoded in the QR code. Scanning it adds the account to the authenticator app.
export function otpauthUrl(secret, accountName, issuer = "CHAS") {
  const label = encodeURIComponent(`${issuer}:${accountName}`);
  const params = new URLSearchParams({ secret, issuer, algorithm: "SHA1", digits: DIGITS, period: STEP_SECONDS });
  return `otpauth://totp/${label}?${params}`;
}
