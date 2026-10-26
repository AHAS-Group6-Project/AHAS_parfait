// Creates a demo admin, a few doctors and a patient. Safe to re-run: existing emails are skipped.
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";

const PASSWORD = "Password123";

const USERS = [
  { name: "Admin User", email: "admin@hospital.test", role: "admin" },
  { name: "Dr. Amina Okafor", email: "amina@hospital.test", role: "doctor", specialty: "General Medicine", bio: "Family physician, 12 years in primary care." },
  { name: "Dr. Daniel Mensah", email: "daniel@hospital.test", role: "doctor", specialty: "Cardiology", bio: "Interventional cardiologist." },
  { name: "Dr. Sofia Rossi", email: "sofia@hospital.test", role: "doctor", specialty: "Dermatology", bio: "Medical and paediatric dermatology." },
  { name: "Dr. Kenji Tanaka", email: "kenji@hospital.test", role: "doctor", specialty: "Neurology", bio: "Headache and migraine clinic lead." },
  { name: "Dr. Grace Njoroge", email: "grace@hospital.test", role: "doctor", specialty: "Pediatrics", bio: "Child health and vaccinations." },
  { name: "Test Patient", email: "patient@hospital.test", role: "patient" },
];

await connectDB();
for (const data of USERS) {
  if (await User.exists({ email: data.email })) {
    console.log(`skip  ${data.email}`);
    continue;
  }
  await User.create({ ...data, password: PASSWORD });
  console.log(`added ${data.email} (${data.role})`);
}
console.log(`\nAll demo accounts use the password: ${PASSWORD}`);
await mongoose.disconnect();
