import rateLimit from "express-rate-limit";

// Limits login and register attempts: at most 10 per 15 minutes from the same address.
// This stops attackers from trying thousands of passwords (a "brute-force" attack).
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many attempts. Please wait 15 minutes and try again." },
  skip: () => process.env.NODE_ENV === "test", // the automated tests log in many times
});
