import { assertString } from "../middleware/validate.js";
import User from "../models/User.js";
import { triage } from "../services/triageAgent.js";

export async function runTriage(req, res) {
  assertString(req.body.symptoms, "Symptoms", 1000);
  const result = triage(req.body.symptoms);
  const doctors = await User.find({ role: "doctor", isActive: true, specialty: result.specialty })
    .select("name specialty bio")
    .limit(5);
  res.json({ ...result, doctors, disclaimer: "This is not a diagnosis. Always follow advice from a medical professional." });
}
