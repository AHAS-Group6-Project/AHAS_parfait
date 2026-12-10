import { Router } from "express";
import {
  createUser,
  deleteUser,
  listDoctors,
  listUsers,
  resetTwoFactor,
  updateUser,
} from "../controllers/user.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, requireRole("admin"), listUsers); // only admins
router.post("/", requireAuth, requireRole("admin"), createUser); // only admins
router.patch("/:id", requireAuth, requireRole("admin"), updateUser); // only admins: role, approve, disable
router.delete("/:id/2fa", requireAuth, requireRole("admin"), resetTwoFactor); // only admins
router.delete("/:id", requireAuth, requireRole("admin"), deleteUser); // only admins
router.get("/doctors", requireAuth, listDoctors); // any logged-in user

export default router;
