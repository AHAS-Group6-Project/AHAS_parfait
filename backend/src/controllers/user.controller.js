import mongoose from "mongoose";
import { BOOKABLE_DOCTOR, SPECIALTIES } from "../config/constants.js";
import { isValidEmail, passwordProblem } from "../config/validation.js";
import Appointment from "../models/Appointment.js";
import User from "../models/User.js";
import { appUrl, sendEmail } from "../services/mailer.js";

// GET /api/specialties  (anyone: used by the register form)
export function listSpecialties(req, res) {
  res.json({ specialties: SPECIALTIES });
}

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

// GET /api/users/doctors?specialty=Cardiology  (any logged-in user)
// Returns the doctors, optionally only one specialty, sorted by name.
export async function listDoctors(req, res) {
  try {
    const filter = { role: "doctor" };
    if (typeof req.query.specialty === "string" && req.query.specialty) filter.specialty = req.query.specialty;
    // Patients and doctors only see doctors who are approved and active. Admins see everyone.
    if (req.user.role !== "admin") Object.assign(filter, BOOKABLE_DOCTOR);

    const doctors = await User.find(filter).select("name email specialty approved disabled").sort({ name: 1 });
    res.json({ doctors });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/users  (admin only)
// Lets an admin create any kind of account, including doctors and other admins.
export async function createUser(req, res) {
  try {
    const { name, email, password, role, specialty } = req.body;

    if (typeof name !== "string" || !name.trim() || !email || !password || !role) {
      return res.status(400).json({ message: "Name, email, password and role are required" });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }
    const weakPassword = passwordProblem(password);
    if (weakPassword) {
      return res.status(400).json({ message: weakPassword });
    }
    if (!["patient", "doctor", "admin"].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    if (role === "doctor" && !SPECIALTIES.includes(specialty)) {
      return res.status(400).json({ message: "Please choose a specialty for the doctor" });
    }
    if (await User.findOne({ email: email.toLowerCase() })) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const user = await User.create({
      name,
      email,
      password,
      role,
      specialty: role === "doctor" ? specialty : undefined,
    });
    res.status(201).json({ user: { _id: user._id, name, email: user.email, role, specialty: user.specialty } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// PATCH /api/users/:id  (admin only)
// Body: any of { role, specialty, approved, disabled }.
// - role / specialty: change what the user is (a doctor needs a specialty)
// - approved: true = a self-registered doctor becomes visible to patients
// - disabled: true = the user can't log in any more (and is logged out); false = allowed again
export async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const { role, specialty, approved, disabled } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    const isSelf = id === req.user._id.toString();
    if (isSelf && (role !== undefined || disabled !== undefined)) {
      // Otherwise an admin could lock themselves out, possibly leaving no admin at all.
      return res.status(400).json({ message: "You cannot change your own role or disable your own account" });
    }
    if (role !== undefined && !["patient", "doctor", "admin"].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    if (specialty !== undefined && !SPECIALTIES.includes(specialty)) {
      return res.status(400).json({ message: "Invalid specialty" });
    }
    if (approved !== undefined && typeof approved !== "boolean") {
      return res.status(400).json({ message: "approved must be true or false" });
    }
    if (disabled !== undefined && typeof disabled !== "boolean") {
      return res.status(400).json({ message: "disabled must be true or false" });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const newRole = role ?? user.role;
    if (newRole === "doctor" && !(specialty ?? user.specialty)) {
      return res.status(400).json({ message: "Please choose a specialty for the doctor" });
    }
    // A doctor with upcoming appointments can't stop being a doctor: their patients would be
    // left with appointments nobody looks after. Cancel or complete them first.
    if (user.role === "doctor" && newRole !== "doctor") {
      const upcoming = await Appointment.countDocuments({ doctor: id, status: { $in: ["pending", "confirmed"] } });
      if (upcoming > 0) {
        return res.status(409).json({
          message: `This doctor still has ${upcoming} upcoming appointment(s). Cancel or complete them first.`,
        });
      }
    }

    user.role = newRole;
    user.specialty = newRole === "doctor" ? (specialty ?? user.specialty) : undefined;
    // Making someone a doctor is an admin decision, so it counts as approval.
    if (role === "doctor") user.approved = true;
    if (approved !== undefined) user.approved = approved;
    const wasApproved = user.isModified("approved") && user.approved;
    if (disabled !== undefined) user.disabled = disabled;
    await user.save();

    // Let a doctor know they can now receive appointments.
    if (wasApproved && user.role === "doctor") {
      await sendEmail({
        to: user.email,
        subject: "Your CHAS doctor account is approved",
        text:
          `Hello ${user.name},\n\n` +
          `An administrator approved your doctor account. Patients can now find you and book appointments.\n\n` +
          `${appUrl()}/login\n`,
      }).catch((error) => console.error("Could not send the email:", error.message));
    }

    res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        specialty: user.specialty,
        approved: user.approved,
        disabled: user.disabled,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// DELETE /api/users/:id/2fa  (admin only)
// Turns off two-factor authentication for a user who lost their phone and their backup codes.
// The admin should first check, in person or by phone, that the request really comes from them.
export async function resetTwoFactor(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    const user = await User.findByIdAndUpdate(
      id,
      {
        $set: { twoFactorEnabled: false },
        $unset: { twoFactorSecret: 1, twoFactorPendingSecret: 1, twoFactorBackupCodes: 1, twoFactorLastStep: 1 },
      },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json({ message: "Two-factor authentication turned off" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// DELETE /api/users/:id  (admin only)
// Deletes a user and all of their appointments.
export async function deleteUser(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (id === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot delete your own account" });
    }

    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    await Appointment.deleteMany({ $or: [{ patient: id }, { doctor: id }] });
    res.json({ message: "User deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}
