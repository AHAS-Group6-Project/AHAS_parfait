// Creates one demo account per role. Run with: npm run seed
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";

const demoUsers = [
  { name: "Admin User", email: "admin@hospital.test", role: "admin" },
  { name: "Dr. Amina Okafor", email: "doctor@hospital.test", role: "doctor" },
  { name: "Test Patient", email: "patient@hospital.test", role: "patient" },
];

await connectDB();

for (const data of demoUsers) {
  const exists = await User.findOne({ email: data.email });
  if (exists) {
    console.log("already exists:", data.email);
  } else {
    await User.create({ ...data, password: "password123" });
    console.log("created:", data.email);
  }
}

console.log("All demo accounts use the password: password123");
await mongoose.disconnect();
