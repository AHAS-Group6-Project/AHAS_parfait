import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import User from "../models/User.js";
import { HttpError } from "./error.js";

export const COOKIE_NAME = "token";

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: env.isProd, sameSite: "lax" });
}

// Accepts the httpOnly cookie (browser) or a Bearer token (API clients / agents).
export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization;
  const token = req.cookies?.[COOKIE_NAME] || (header?.startsWith("Bearer ") ? header.slice(7) : null);
  if (!token) throw new HttpError(401, "Not authenticated");

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, "Session expired, please log in again");
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new HttpError(401, "Account not found or disabled");
  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user.role)) throw new HttpError(403, "You do not have access to this resource");
    next();
  };
}
