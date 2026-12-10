import mongoose from "mongoose";
import { BOOKABLE_DOCTOR, TIME_SLOTS } from "../config/constants.js";
import Appointment from "../models/Appointment.js";
import User from "../models/User.js";

// Statuses that still hold a time slot (cancelled and completed ones free it).
const ACTIVE = ["pending", "confirmed"];

// Today's date as "YYYY-MM-DD".
function today() {
  return new Date().toISOString().slice(0, 10);
}

// Load the patient's and doctor's names along with the appointment.
function withPeople(query) {
  return query.populate("patient", "name email").populate("doctor", "name email specialty");
}

// GET /api/appointments
// Patients see their own, doctors see theirs, admins see all.
export async function listAppointments(req, res) {
  try {
    const filter = {};
    if (req.user.role === "patient") filter.patient = req.user._id;
    if (req.user.role === "doctor") filter.doctor = req.user._id;

    const appointments = await withPeople(Appointment.find(filter)).sort({ date: 1, time: 1 });
    res.json({ appointments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// GET /api/appointments/slots?doctor=<id>&date=YYYY-MM-DD
// Returns every time of the day, marked available or not.
export async function getSlots(req, res) {
  try {
    const { doctor, date } = req.query;

    if (!mongoose.isValidObjectId(doctor) || !/^\d{4}-\d{2}-\d{2}$/.test(date || "")) {
      return res.status(400).json({ message: "A doctor and a date are required" });
    }

    const booked = await Appointment.find({ doctor, date, status: { $in: ACTIVE } });
    const takenTimes = booked.map((a) => a.time);

    const slots = TIME_SLOTS.map((time) => ({ time, available: !takenTimes.includes(time) }));
    res.json({ date, slots });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/appointments  (patients only)
export async function createAppointment(req, res) {
  try {
    const { doctorId, date, time, reason } = req.body;

    if (!doctorId || !date || !time || !reason) {
      return res.status(400).json({ message: "Doctor, date, time and reason are required" });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today()) {
      return res.status(400).json({ message: "Please choose today or a future date" });
    }
    if (!TIME_SLOTS.includes(time)) {
      return res.status(400).json({ message: "Invalid time" });
    }
    if (!mongoose.isValidObjectId(doctorId)) {
      return res.status(400).json({ message: "Invalid doctor" });
    }

    // Patients must confirm their email first, so the hospital can reach them about the visit.
    if (req.user.emailVerified === false) {
      return res.status(403).json({
        message: "Please confirm your email address before booking. Check your inbox for the link.",
      });
    }

    // Only approved, active doctors can be booked.
    const doctor = await User.findOne({ _id: doctorId, role: "doctor", ...BOOKABLE_DOCTOR });
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    // The slot must still be free for the doctor, and the patient can't be in two places at once.
    const doctorBusy = await Appointment.findOne({ doctor: doctorId, date, time, status: { $in: ACTIVE } });
    if (doctorBusy) {
      return res.status(409).json({ message: "This time is no longer available. Please choose another." });
    }
    const patientBusy = await Appointment.findOne({ patient: req.user._id, date, time, status: { $in: ACTIVE } });
    if (patientBusy) {
      return res.status(409).json({ message: "You already have an appointment at this time" });
    }

    const created = await Appointment.create({ patient: req.user._id, doctor: doctorId, date, time, reason });
    const appointment = await withPeople(Appointment.findById(created._id));
    res.status(201).json({ appointment });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// What each role may change an appointment to.
const ALLOWED = {
  patient: ["cancelled"],
  doctor: ["confirmed", "completed", "cancelled"],
  admin: ["cancelled"],
};

// PATCH /api/appointments/:id/status   body: { status, notes }
export async function updateStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const role = req.user.role;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid appointment id" });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({ message: "Appointment not found" });
    }

    // Patients and doctors can only touch their own appointments.
    const userId = req.user._id.toString();
    if (role === "patient" && appointment.patient.toString() !== userId) {
      return res.status(403).json({ message: "You are not allowed to do this" });
    }
    if (role === "doctor" && appointment.doctor.toString() !== userId) {
      return res.status(403).json({ message: "You are not allowed to do this" });
    }

    if (!ALLOWED[role].includes(status)) {
      return res.status(403).json({ message: "You are not allowed to do this" });
    }
    if (!ACTIVE.includes(appointment.status)) {
      return res.status(400).json({ message: "This appointment is already closed" });
    }
    if (status === "completed" && appointment.status !== "confirmed") {
      return res.status(400).json({ message: "Only confirmed appointments can be completed" });
    }

    appointment.status = status;
    if (role === "doctor" && typeof notes === "string") appointment.notes = notes;
    await appointment.save();

    const updated = await withPeople(Appointment.findById(id));
    res.json({ appointment: updated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}
