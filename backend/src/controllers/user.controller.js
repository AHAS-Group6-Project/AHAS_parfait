import { HttpError } from "../middleware/error.js";
import { assertEmail, assertPassword, assertString } from "../middleware/validate.js";
import User, { ROLES, SPECIALTIES } from "../models/User.js";

export async function listDoctors(req, res) {
  const filter = { role: "doctor", isActive: true };
  if (SPECIALTIES.includes(req.query.specialty)) filter.specialty = req.query.specialty;
  const doctors = await User.find(filter).select("name specialty bio").sort({ name: 1 });
  res.json({ doctors, specialties: SPECIALTIES });
}

export async function listUsers(req, res) {
  const filter = {};
  if (ROLES.includes(req.query.role)) filter.role = req.query.role;
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ users });
}

export async function createUser(req, res) {
  const { name, email, password, role, specialty, phone, bio } = req.body;
  assertString(name, "Name", 80);
  assertEmail(email);
  assertPassword(password);
  if (!ROLES.includes(role)) throw new HttpError(400, "Invalid role");
  if (role === "doctor" && !SPECIALTIES.includes(specialty)) throw new HttpError(400, "Doctors need a valid specialty");

  const user = await User.create({
    name, email, password, role, phone, bio,
    specialty: role === "doctor" ? specialty : null,
  });
  res.status(201).json({ user });
}

export async function setUserActive(req, res) {
  if (req.params.id === req.user._id.toString()) throw new HttpError(400, "You cannot disable your own account");
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: Boolean(req.body.isActive) }, { new: true });
  if (!user) throw new HttpError(404, "User not found");
  res.json({ user });
}
