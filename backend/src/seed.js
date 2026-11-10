// Creates demo accounts and a few appointments. Run with: npm run seed
// Safe to run several times: existing accounts are skipped.
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import Appointment from "./models/Appointment.js";
import User from "./models/User.js";

const demoUsers = [
  { name: "Admin User", email: "admin@hospital.test", role: "admin" },
  { name: "Dr. Amina Okafor", email: "doctor@hospital.test", role: "doctor", specialty: "General Medicine" },
  { name: "Dr. Daniel Mensah", email: "daniel@hospital.test", role: "doctor", specialty: "Cardiology" },
  { name: "Dr. Sofia Rossi", email: "sofia@hospital.test", role: "doctor", specialty: "Dermatology" },
  { name: "Dr. Kenji Tanaka", email: "kenji@hospital.test", role: "doctor", specialty: "Neurology" },
  { name: "Dr. Grace Njoroge", email: "grace@hospital.test", role: "doctor", specialty: "Pediatrics" },
  { name: "Dr. Omar Haddad", email: "omar@hospital.test", role: "doctor", specialty: "Orthopedics" },
  { name: "Test Patient", email: "patient@hospital.test", role: "patient" },
  { name: "Maria Lopez", email: "maria@hospital.test", role: "patient" },
];

// The date "days" days from today, as "YYYY-MM-DD".
function inDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

await connectDB();

for (const data of demoUsers) {
  const exists = await User.findOne({ email: data.email });
  if (exists) {
    // Older demo doctors were created without a specialty: add it.
    if (data.specialty && !exists.specialty) {
      exists.specialty = data.specialty;
      await exists.save();
    }
    console.log("already exists:", data.email);
  } else {
    await User.create({ ...data, password: "password123" });
    console.log("created:", data.email);
  }
}

// Add a few demo appointments, only if there are none yet.
if ((await Appointment.countDocuments()) === 0) {
  const find = (email) => User.findOne({ email });
  const patient = await find("patient@hospital.test");
  const maria = await find("maria@hospital.test");
  const amina = await find("doctor@hospital.test");
  const daniel = await find("daniel@hospital.test");
  const sofia = await find("sofia@hospital.test");

  await Appointment.create([
    { patient: patient._id, doctor: amina._id, date: inDays(1), time: "09:30", reason: "Annual check-up", status: "confirmed" },
    { patient: patient._id, doctor: daniel._id, date: inDays(3), time: "11:00", reason: "Chest tightness when climbing stairs" },
    { patient: maria._id, doctor: amina._id, date: inDays(1), time: "10:00", reason: "Persistent cough for two weeks" },
    { patient: maria._id, doctor: sofia._id, date: inDays(5), time: "14:30", reason: "Skin rash on both arms" },
    { patient: patient._id, doctor: amina._id, date: inDays(-7), time: "15:00", reason: "Flu symptoms", status: "completed", notes: "Rest and fluids. Follow up if fever persists." },
  ]);
  console.log("created 5 demo appointments");
}

console.log("All demo accounts use the password: password123");
await mongoose.disconnect();
