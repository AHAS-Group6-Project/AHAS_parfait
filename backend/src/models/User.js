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

    // When the password was last changed. Login tokens issued before this are refused,
    // so resetting a password signs out every device.
    passwordChangedAt: { type: Date },

    // Password reset ("Forgot password?"). We store only a hash of the token sent by email.
    // select: false = never loaded unless asked for explicitly, so it is never sent to the browser.
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },

    // Two-factor authentication with an authenticator app.
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: { type: String, select: false }, // encrypted (see services/security.js)
    twoFactorPendingSecret: { type: String, select: false }, // during setup, before the first code is confirmed
    twoFactorBackupCodes: { type: [String], select: false, default: undefined }, // SHA-256 hashes, each usable once
    twoFactorLastStep: { type: Number, select: false }, // last code used, so it can't be used again
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Before saving, replace the plain password with a hashed one.
// We never store the real password in the database.
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return; // only hash when the password changed
  this.password = await bcrypt.hash(this.password, 10);
  // Record when the password changed (not for new accounts), so older login tokens stop working.
  if (!this.isNew) this.passwordChangedAt = new Date();
});

// Check a password typed at login against the stored hash.
userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

export default mongoose.model("User", userSchema);
