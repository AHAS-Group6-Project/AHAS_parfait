import { Router } from "express";
import { triage } from "../controllers/assistant.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.post("/triage", requireAuth, triage); // suggest a specialty and doctors

export default router;
