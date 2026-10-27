import { Router } from "express";
import { listDoctors, listUsers } from "../controllers/user.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, requireRole("admin"), listUsers); // only admins
router.get("/doctors", requireAuth, listDoctors); // any logged-in user

export default router;
