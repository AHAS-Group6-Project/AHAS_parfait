import { HttpError } from "./error.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function assertEmail(email) {
  if (typeof email !== "string" || !EMAIL_RE.test(email)) throw new HttpError(400, "Enter a valid email address");
}

export function assertPassword(password) {
  if (typeof password !== "string" || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new HttpError(400, "Password must be at least 8 characters and include a letter and a number");
  }
}

export function assertString(value, field, max = 200) {
  if (typeof value !== "string" || !value.trim()) throw new HttpError(400, `${field} is required`);
  if (value.length > max) throw new HttpError(400, `${field} must be at most ${max} characters`);
}
