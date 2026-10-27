import User from "../models/User.js";

// GET /api/users  (admin only)
// Returns every user, newest first, without passwords.
export async function listUsers(req, res) {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 });
    res.json({ users });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// GET /api/users/doctors  (any logged-in user)
// Returns the list of doctors, so patients can see who works at the hospital.
export async function listDoctors(req, res) {
  try {
    const doctors = await User.find({ role: "doctor" }).select("name email").sort({ name: 1 });
    res.json({ doctors });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}
