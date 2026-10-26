import { Router } from "express";
import rateLimit from "express-rate-limit";
import * as agent from "../controllers/agent.controller.js";
import * as appointments from "../controllers/appointment.controller.js";
import * as auth from "../controllers/auth.controller.js";
import * as dashboard from "../controllers/dashboard.controller.js";
import * as users from "../controllers/user.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again in a few minutes." },
});

router.get("/health", (_req, res) => res.json({ status: "ok" }));

router.post("/auth/register", authLimiter, auth.register);
router.post("/auth/login", authLimiter, auth.login);
router.post("/auth/logout", auth.logout);
router.get("/auth/me", requireAuth, auth.me);
router.patch("/auth/me", requireAuth, auth.updateMe);
router.patch("/auth/password", requireAuth, authLimiter, auth.changePassword);

router.get("/doctors", requireAuth, users.listDoctors);

router.get("/appointments", requireAuth, appointments.listAppointments);
router.post("/appointments", requireAuth, requireRole("patient"), appointments.createAppointment);
router.patch("/appointments/:id/status", requireAuth, appointments.updateStatus);

router.get("/dashboard/stats", requireAuth, dashboard.getStats);

router.post("/agent/triage", requireAuth, agent.runTriage);

router.get("/users", requireAuth, requireRole("admin"), users.listUsers);
router.post("/users", requireAuth, requireRole("admin"), users.createUser);
router.patch("/users/:id/active", requireAuth, requireRole("admin"), users.setUserActive);

export default router;
