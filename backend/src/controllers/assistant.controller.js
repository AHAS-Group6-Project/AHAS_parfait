import { BOOKABLE_DOCTOR } from "../config/constants.js";
import User from "../models/User.js";
import { suggestSpecialty } from "../services/assistant.js";

// POST /api/assistant/triage   body: { message }
// Suggests a specialty for the patient's symptoms and the doctors who practise it.
export async function triage(req, res) {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ message: "Please describe your symptoms" });
    }

    const result = suggestSpecialty(message);

    // Doctors of that specialty. If there are none yet, offer every doctor instead.
    // Only approved, active doctors are suggested.
    let doctors = await User.find({ role: "doctor", specialty: result.specialty, ...BOOKABLE_DOCTOR }).select(
      "name email specialty"
    );
    if (doctors.length === 0) {
      doctors = await User.find({ role: "doctor", ...BOOKABLE_DOCTOR }).select("name email specialty").sort({ name: 1 });
    }

    res.json({ ...result, doctors });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}
