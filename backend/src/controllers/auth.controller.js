import { clearAuthCookie, setAuthCookie, signToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/error.js";
import { assertEmail, assertPassword, assertString } from "../middleware/validate.js";
import User from "../models/User.js";

function sendSession(res, user, status = 200) {
  const token = signToken(user);
  setAuthCookie(res, token);
  res.status(status).json({ user, token });
}

export async function register(req, res) {
  const { name, email, password, phone } = req.body;
  assertString(name, "Name", 80);
  assertEmail(email);
  assertPassword(password);

  // Public sign-up always creates patients; doctors and admins are created by an admin.
  const user = await User.create({ name, email, password, phone, role: "patient" });
  sendSession(res, user, 201);
}

export async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, "Email and password are required");

  const user = await User.findOne({ email: String(email).toLowerCase() }).select("+password");
  if (!user || !(await user.comparePassword(String(password)))) throw new HttpError(401, "Invalid email or password");
  if (!user.isActive) throw new HttpError(403, "This account has been disabled");

  sendSession(res, user);
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ message: "Logged out" });
}

export function me(req, res) {
  res.json({ user: req.user });
}

export async function updateMe(req, res) {
  const { name, phone, bio } = req.body;
  if (name !== undefined) {
    assertString(name, "Name", 80);
    req.user.name = name;
  }
  if (phone !== undefined) req.user.phone = String(phone);
  if (bio !== undefined && req.user.role === "doctor") req.user.bio = String(bio);
  await req.user.save();
  res.json({ user: req.user });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.comparePassword(String(currentPassword || "")))) throw new HttpError(400, "Current password is incorrect");
  assertPassword(newPassword);
  user.password = newPassword;
  await user.save();
  sendSession(res, user);
}
