import mongoose from "mongoose";

export const STATUSES = ["pending", "confirmed", "completed", "cancelled"];

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: Date, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: { type: String, enum: STATUSES, default: "pending" },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    triage: {
      specialty: String,
      urgency: { type: String, enum: ["low", "medium", "high", null], default: null },
    },
  },
  { timestamps: true }
);

appointmentSchema.index({ doctor: 1, date: 1 });
appointmentSchema.index({ patient: 1, date: -1 });

export default mongoose.model("Appointment", appointmentSchema);
