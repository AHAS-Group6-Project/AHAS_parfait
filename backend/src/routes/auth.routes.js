import { Router } from "express";
import {
  changePassword,
  disableTwoFactor,
  enableTwoFactor,
  forgotPassword,
  login,
  loginTwoFactor,
  logout,
  me,
  register,
  resendVerification,
  resetPassword,
  setupTwoFactor,
  verifyEmail,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter, passwordResetLimiter, twoFactorLimiter } from "../middleware/rateLimit.js";

const router = Router();

router.post("/register", authLimiter, register); // authLimiter: at most 10 tries per 15 minutes
router.post("/login", authLimiter, login);
router.post("/login/2fa", twoFactorLimiter, loginTwoFactor); // second step when 2FA is on
router.post("/logout", logout);
router.get("/me", requireAuth, me); // requireAuth runs before me()

// Password recovery
router.post("/forgot-password", passwordResetLimiter, forgotPassword);
router.post("/reset-password", passwordResetLimiter, resetPassword);
router.post("/change-password", requireAuth, authLimiter, changePassword);

// Email verification
router.post("/verify-email", passwordResetLimiter, verifyEmail);
router.post("/resend-verification", requireAuth, passwordResetLimiter, resendVerification);

// Two-factor authentication settings (for the logged-in user)
router.post("/2fa/setup", requireAuth, setupTwoFactor);
router.post("/2fa/enable", requireAuth, twoFactorLimiter, enableTwoFactor);
router.post("/2fa/disable", requireAuth, twoFactorLimiter, disableTwoFactor);

export default router;
