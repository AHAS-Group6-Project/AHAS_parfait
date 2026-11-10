import mongoose from "mongoose";
import { STATUSES, TIME_SLOTS } from "../config/constants.js";

// One appointment between a patient and a doctor.
const appointmentSchema = new mongoose.Schema(
  {
    // "ref" tells Mongoose which model these ids point to, so .populate() can load them.
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true }, // "YYYY-MM-DD"
    time: { type: String, required: true, enum: TIME_SLOTS }, // "HH:MM"
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: { type: String, enum: STATUSES, default: "pending" },
    notes: { type: String, trim: true, default: "" }, // written by the doctor
  },
  { timestamps: true }
);

export default mongoose.model("Appointment", appointmentSchema);
