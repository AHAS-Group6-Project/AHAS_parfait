import { HttpError } from "../middleware/error.js";
import { assertString } from "../middleware/validate.js";
import Appointment, { STATUSES } from "../models/Appointment.js";
import User from "../models/User.js";

const POPULATE = [
  { path: "patient", select: "name email phone" },
  { path: "doctor", select: "name email specialty" },
];

function scopeFor(user) {
  if (user.role === "patient") return { patient: user._id };
  if (user.role === "doctor") return { doctor: user._id };
  return {};
}

export async function listAppointments(req, res) {
  const filter = scopeFor(req.user);
  if (STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const upcoming = req.query.upcoming === "true";
  if (upcoming) filter.date = { $gte: new Date() };

  const appointments = await Appointment.find(filter)
    .populate(POPULATE)
    .sort({ date: upcoming ? 1 : -1 })
    .limit(Math.min(Number(req.query.limit) || 100, 200));
  res.json({ appointments });
}

export async function createAppointment(req, res) {
  const { doctorId, date, reason, triage } = req.body;
  assertString(reason, "Reason", 500);

  const when = new Date(date);
  if (Number.isNaN(when.getTime())) throw new HttpError(400, "A valid date is required");
  if (when <= new Date()) throw new HttpError(400, "Appointment must be in the future");

  const doctor = await User.findOne({ _id: doctorId, role: "doctor", isActive: true });
  if (!doctor) throw new HttpError(404, "Doctor not found");

  // Slots are 30 minutes; reject anything overlapping an active booking for the doctor.
  const clash = await Appointment.exists({
    doctor: doctor._id,
    status: { $in: ["pending", "confirmed"] },
    date: { $gt: new Date(when.getTime() - 30 * 60 * 1000), $lt: new Date(when.getTime() + 30 * 60 * 1000) },
  });
  if (clash) throw new HttpError(409, "That time slot is already booked. Please choose another.");

  const appointment = await Appointment.create({
    patient: req.user._id,
    doctor: doctor._id,
    date: when,
    reason,
    triage: triage ? { specialty: triage.specialty, urgency: triage.urgency } : undefined,
  });
  await appointment.populate(POPULATE);
  res.status(201).json({ appointment });
}

const ALLOWED_STATUSES = {
  patient: ["cancelled"],
  doctor: ["confirmed", "completed", "cancelled"],
  admin: STATUSES,
};

export async function updateStatus(req, res) {
  const { status, notes } = req.body;
  if (!ALLOWED_STATUSES[req.user.role].includes(status)) {
    throw new HttpError(403, `You cannot set an appointment to "${status}"`);
  }

  const appointment = await Appointment.findOne({ _id: req.params.id, ...scopeFor(req.user) });
  if (!appointment) throw new HttpError(404, "Appointment not found");
  if (["completed", "cancelled"].includes(appointment.status) && req.user.role !== "admin") {
    throw new HttpError(400, `This appointment is already ${appointment.status}`);
  }

  appointment.status = status;
  if (notes !== undefined && req.user.role !== "patient") appointment.notes = String(notes);
  await appointment.save();
  await appointment.populate(POPULATE);
  res.json({ appointment });
}
