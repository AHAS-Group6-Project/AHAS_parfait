import { Router } from "express";
import {
  createAppointment,
  getSlots,
  listAppointments,
  updateStatus,
} from "../controllers/appointment.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, listAppointments); // each role sees its own
router.get("/slots", requireAuth, getSlots); // free times of a doctor on a date
router.post("/", requireAuth, requireRole("patient"), createAppointment); // only patients book
router.patch("/:id/status", requireAuth, updateStatus); // rules per role in the controller

export default router;
