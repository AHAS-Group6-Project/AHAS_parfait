import jwt from "jsonwebtoken";
import { SPECIALTIES } from "../config/constants.js";
import { isValidEmail, passwordProblem } from "../config/validation.js";
import User from "../models/User.js";

// Create a token for the user and store it in a cookie.
// httpOnly means JavaScript in the browser cannot read the cookie (safer).
// The session lasts 1 day: after that, the user must log in again.
function sendToken(res, user) {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1d" });
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // on the live site, only send over HTTPS
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000, // 1 day in milliseconds
  });
}

// Remove the password before sending a user back to the browser.
function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role, specialty: user.specialty };
}

// POST /api/auth/register
export async function register(req, res) {
  try {
    const { name, email, password, role, specialty } = req.body;

    if (typeof name !== "string" || !name.trim() || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }
    const weakPassword = passwordProblem(password);
    if (weakPassword) {
      return res.status(400).json({ message: weakPassword });
    }
    // Admins cannot sign up themselves, only patients and doctors.
    if (role !== "patient" && role !== "doctor") {
      return res.status(400).json({ message: "Role must be patient or doctor" });
    }
    // Doctors must choose their specialty, so patients can find them.
    if (role === "doctor" && !SPECIALTIES.includes(specialty)) {
      return res.status(400).json({ message: "Please choose your specialty" });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const user = await User.create({
      name,
      email,
      password,
      role,
      specialty: role === "doctor" ? specialty : undefined,
    });
    sendToken(res, user);
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/login
export async function login(req, res) {
  try {
    const { email, password } = req.body;

    // Both must be plain text. An attacker could send an object like { "$ne": "" } instead of an
    // email, hoping the database reads it as a command ("NoSQL injection"): we refuse it here.
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    // Same message for "no user" and "wrong password", so attackers can't guess emails.
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    sendToken(res, user);
    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/logout
export function logout(req, res) {
  res.clearCookie("token");
  res.json({ message: "Logged out" });
}

// GET /api/auth/me  (protected: requireAuth runs first and sets req.user)
export function me(req, res) {
  res.json({ user: publicUser(req.user) });
}
