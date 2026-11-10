import { Router } from "express";
import { login, logout, me, register } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";

const router = Router();

router.post("/register", authLimiter, register); // authLimiter: at most 10 tries per 15 minutes
router.post("/login", authLimiter, login);
router.post("/logout", logout);
router.get("/me", requireAuth, me); // requireAuth runs before me()

export default router;
