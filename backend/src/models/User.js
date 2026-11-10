import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { SPECIALTIES } from "../config/constants.js";

// The shape of a user document in the "users" collection.
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["patient", "doctor", "admin"], default: "patient" },
    specialty: { type: String, enum: SPECIALTIES }, // only for doctors
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Before saving, replace the plain password with a hashed one.
// We never store the real password in the database.
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return; // only hash when the password changed
  this.password = await bcrypt.hash(this.password, 10);
});

// Check a password typed at login against the stored hash.
userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

export default mongoose.model("User", userSchema);
