import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { SPECIALTIES } from "../config/constants.js";
import { isValidEmail, passwordProblem } from "../config/validation.js";
import User from "../models/User.js";
import { appUrl, sendEmail } from "../services/mailer.js";
import {
  decrypt,
  encrypt,
  generateBackupCodes,
  normalizeBackupCode,
  randomToken,
  sha256,
} from "../services/security.js";
import { generateSecret, otpauthUrl, verifyCode } from "../services/totp.js";

const RESET_LINK_MINUTES = 30; // how long a password reset link works
const TWO_FACTOR_LOGIN_MINUTES = 5; // how long the user has to type their code after the password

// Create a token for the user and store it in a cookie.
// httpOnly means JavaScript in the browser cannot read the cookie (safer).
// The session lasts 1 day: after that, the user must log in again.
function sendToken(res, user) {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "1d" });
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // on the live site, only send over HTTPS
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000, // 1 day in milliseconds
  });
}

// Remove the password before sending a user back to the browser.
function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    specialty: user.specialty,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    emailVerified: user.emailVerified !== false,
    approved: user.approved !== false,
  };
}

const DISABLED_MESSAGE = "This account has been disabled. Please contact the hospital.";
const VERIFY_LINK_HOURS = 24; // how long an email verification link works

// Creates a new verification link for the user and emails it.
// A new link replaces any older one.
async function sendVerificationEmail(user) {
  const token = randomToken();
  user.emailVerificationTokenHash = sha256(token);
  user.emailVerificationExpires = new Date(Date.now() + VERIFY_LINK_HOURS * 60 * 60 * 1000);
  await user.save();

  const link = `${appUrl()}/verify-email?token=${token}`;
  await sendEmail({
    to: user.email,
    subject: "Confirm your CHAS email address",
    text:
      `Hello ${user.name},\n\n` +
      `Welcome to CHAS. Please confirm that this is your email address by opening this link ` +
      `within ${VERIFY_LINK_HOURS} hours:\n\n${link}\n\n` +
      `If you did not create an account, you can ignore this email.\n`,
  });
}

// Checks a second-factor code: either the 6 digits from the authenticator app, or a backup code.
// The user must be loaded with +twoFactorSecret. Returns { ok, usedBackupCode }.
async function checkSecondFactor(user, code) {
  if (typeof code !== "string" || !code.trim()) return { ok: false };
  const typed = code.replace(/\s/g, "");

  // 6 digits: a code from the authenticator app.
  if (/^\d{6}$/.test(typed)) {
    const step = verifyCode(decrypt(user.twoFactorSecret), typed);
    if (step === null) return { ok: false };
    // Accept each code only once: record its step, but only if it is newer than the last one used.
    // Doing the check inside the update makes it safe even if two requests arrive at the same time.
    const result = await User.updateOne(
      { _id: user._id, $or: [{ twoFactorLastStep: { $exists: false } }, { twoFactorLastStep: { $lt: step } }] },
      { $set: { twoFactorLastStep: step } }
    );
    return { ok: result.modifiedCount === 1 };
  }

  // Otherwise: a backup code. Remove it from the list so it can only be used once.
  const hash = sha256(normalizeBackupCode(typed));
  const result = await User.updateOne(
    { _id: user._id, twoFactorBackupCodes: hash },
    { $pull: { twoFactorBackupCodes: hash } }
  );
  return { ok: result.modifiedCount === 1, usedBackupCode: true };
}

// POST /api/auth/register
export async function register(req, res) {
  try {
    const { name, email, password, role, specialty } = req.body;

    if (typeof name !== "string" || !name.trim() || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }
    const weakPassword = passwordProblem(password);
    if (weakPassword) {
      return res.status(400).json({ message: weakPassword });
    }
    // Admins cannot sign up themselves, only patients and doctors.
    if (role !== "patient" && role !== "doctor") {
      return res.status(400).json({ message: "Role must be patient or doctor" });
    }
    // Doctors must choose their specialty, so patients can find them.
    if (role === "doctor" && !SPECIALTIES.includes(specialty)) {
      return res.status(400).json({ message: "Please choose your specialty" });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    const user = await User.create({
      name,
      email,
      password,
      role,
      specialty: role === "doctor" ? specialty : undefined,
      emailVerified: false, // until they click the link in the email
      approved: role !== "doctor", // doctors wait for an admin to check them
    });
    try {
      await sendVerificationEmail(user);
    } catch (error) {
      // The account exists anyway: the user can ask for a new email from the dashboard.
      console.error("Could not send the verification email:", error.message);
    }
    sendToken(res, user);
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/login
export async function login(req, res) {
  try {
    const { email, password } = req.body;

    // Both must be plain text. An attacker could send an object like { "$ne": "" } instead of an
    // email, hoping the database reads it as a command ("NoSQL injection"): we refuse it here.
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    // Same message for "no user" and "wrong password", so attackers can't guess emails.
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (user.disabled) {
      return res.status(403).json({ message: DISABLED_MESSAGE });
    }

    // Two-factor authentication: the password was right, but the user must also type a code
    // from their authenticator app. We don't log them in yet: we give them a short-lived
    // "half-way" token that only POST /api/auth/login/2fa accepts.
    if (user.twoFactorEnabled) {
      const ticket = jwt.sign({ id: user._id, purpose: "2fa" }, process.env.JWT_SECRET, {
        expiresIn: `${TWO_FACTOR_LOGIN_MINUTES}m`,
      });
      res.cookie("twoFactorTicket", ticket, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/api/auth",
        maxAge: TWO_FACTOR_LOGIN_MINUTES * 60 * 1000,
      });
      return res.json({ twoFactorRequired: true });
    }

    sendToken(res, user);
    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/login/2fa  (second step of the login, for users with two-factor authentication)
export async function loginTwoFactor(req, res) {
  try {
    let payload;
    try {
      payload = jwt.verify(req.cookies.twoFactorTicket || "", process.env.JWT_SECRET);
    } catch {
      payload = null;
    }
    if (!payload || payload.purpose !== "2fa") {
      return res.status(401).json({ message: "Your login expired. Please enter your email and password again." });
    }

    const user = await User.findById(payload.id).select("+twoFactorSecret");
    if (!user || !user.twoFactorEnabled) {
      return res.status(401).json({ message: "Your login expired. Please enter your email and password again." });
    }
    if (user.disabled) {
      return res.status(403).json({ message: DISABLED_MESSAGE });
    }

    const { ok, usedBackupCode } = await checkSecondFactor(user, req.body.code);
    if (!ok) {
      return res.status(401).json({ message: "Invalid code. Please try again." });
    }

    res.clearCookie("twoFactorTicket", { path: "/api/auth" });
    sendToken(res, user);

    const answer = { user: publicUser(user) };
    if (usedBackupCode) {
      const fresh = await User.findById(user._id).select("+twoFactorBackupCodes");
      answer.backupCodesLeft = fresh.twoFactorBackupCodes.length;
    }
    res.json(answer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/logout
export function logout(req, res) {
  res.clearCookie("token");
  res.clearCookie("twoFactorTicket", { path: "/api/auth" });
  res.json({ message: "Logged out" });
}

// GET /api/auth/me  (protected: requireAuth runs first and sets req.user)
export function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

// POST /api/auth/forgot-password
// Emails a link to choose a new password. The answer is the same whether the email has an
// account or not, so nobody can use this page to find out who is registered.
export async function forgotPassword(req, res) {
  const answer = { message: "If an account exists for this email, we sent a link to reset the password." };
  try {
    const { email } = req.body;
    if (typeof email !== "string" || !isValidEmail(email)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || user.disabled) return res.json(answer);

    // A long random token goes in the link; the database only keeps its hash.
    // A new request replaces any older link.
    const token = randomToken();
    user.passwordResetTokenHash = sha256(token);
    user.passwordResetExpires = new Date(Date.now() + RESET_LINK_MINUTES * 60 * 1000);
    await user.save();

    const link = `${appUrl()}/reset-password?token=${token}`;
    await sendEmail({
      to: user.email,
      subject: "Reset your CHAS password",
      text:
        `Hello ${user.name},\n\n` +
        `We received a request to reset the password of your CHAS account.\n` +
        `To choose a new password, open this link within ${RESET_LINK_MINUTES} minutes:\n\n${link}\n\n` +
        `If you did not ask for this, you can ignore this email: your password will not change.\n`,
    });

    res.json(answer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/reset-password
// Sets a new password using the token from the email link. The user then logs in normally
// (with their two-factor code if it is turned on: resetting the password does not skip it).
export async function resetPassword(req, res) {
  try {
    const { token, password } = req.body;

    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({ message: "This reset link is invalid or has expired. Please ask for a new one." });
    }
    const weakPassword = passwordProblem(password);
    if (weakPassword) {
      return res.status(400).json({ message: weakPassword });
    }

    const user = await User.findOne({
      passwordResetTokenHash: sha256(token),
      passwordResetExpires: { $gt: new Date() },
    });
    if (!user) {
      return res.status(400).json({ message: "This reset link is invalid or has expired. Please ask for a new one." });
    }

    user.password = password; // hashed by the model before saving; also signs out other devices
    user.passwordResetTokenHash = undefined; // the link can't be used twice
    user.passwordResetExpires = undefined;
    user.emailVerified = true; // opening the emailed link proves the address is theirs
    await user.save();

    await sendEmail({
      to: user.email,
      subject: "Your CHAS password was changed",
      text:
        `Hello ${user.name},\n\n` +
        `The password of your CHAS account was just changed, and every device was logged out.\n` +
        `If this wasn't you, reset your password again right away and contact the hospital.\n`,
    });

    res.json({ message: "Your password was changed. You can now log in." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/verify-email
// Opened from the link in the welcome email. Works without being logged in (the link may be
// opened on another device).
export async function verifyEmail(req, res) {
  try {
    const { token } = req.body;
    const invalid = { message: "This confirmation link is invalid or has expired. Log in to get a new one." };
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json(invalid);
    }

    const user = await User.findOne({
      emailVerificationTokenHash: sha256(token),
      emailVerificationExpires: { $gt: new Date() },
    });
    if (!user) {
      return res.status(400).json(invalid);
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = undefined; // the link can't be used twice
    user.emailVerificationExpires = undefined;
    await user.save();

    res.json({ message: "Your email address is confirmed. Thank you!" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/resend-verification  (logged in)
export async function resendVerification(req, res) {
  try {
    if (req.user.emailVerified !== false) {
      return res.status(400).json({ message: "Your email address is already confirmed" });
    }
    await sendVerificationEmail(req.user);
    res.json({ message: `We sent a new confirmation link to ${req.user.email}.` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not send the email. Please try again later." });
  }
}

// POST /api/auth/change-password  (logged in)
// Needs the current password, so someone using an unlocked computer can't change it.
// Every other device is logged out; this one gets a fresh login token.
export async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (typeof currentPassword !== "string" || !currentPassword || typeof newPassword !== "string") {
      return res.status(400).json({ message: "Current and new password are required" });
    }
    const weakPassword = passwordProblem(newPassword);
    if (weakPassword) {
      return res.status(400).json({ message: weakPassword });
    }

    const user = await User.findById(req.user._id);
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ message: "Your current password is wrong" });
    }
    if (await user.comparePassword(newPassword)) {
      return res.status(400).json({ message: "The new password must be different from the current one" });
    }

    user.password = newPassword; // hashed by the model; older login tokens stop working
    await user.save();
    sendToken(res, user); // keep this device logged in

    await sendEmail({
      to: user.email,
      subject: "Your CHAS password was changed",
      text:
        `Hello ${user.name},\n\n` +
        `The password of your CHAS account was just changed from your account settings, ` +
        `and every other device was logged out.\n` +
        `If this wasn't you, use "Forgot password?" on the login page right away and contact the hospital.\n`,
    }).catch((error) => console.error("Could not send the email:", error.message));

    res.json({ message: "Your password was changed. Other devices were logged out." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/2fa/setup  (logged in)
// First step of turning on two-factor authentication: creates a secret and returns it as a QR
// code to scan with an authenticator app. It is only switched on once the user confirms a code.
export async function setupTwoFactor(req, res) {
  try {
    if (req.user.twoFactorEnabled) {
      return res.status(400).json({ message: "Two-factor authentication is already on" });
    }

    const secret = generateSecret();
    await User.updateOne({ _id: req.user._id }, { $set: { twoFactorPendingSecret: encrypt(secret) } });

    const url = otpauthUrl(secret, req.user.email);
    const qrCode = await QRCode.toDataURL(url, { margin: 1, width: 220 });
    res.json({ qrCode, secret, otpauthUrl: url });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/2fa/enable  (logged in)
// Second step: the user types a code from the app, which proves it was set up correctly.
// Returns backup codes, shown once.
export async function enableTwoFactor(req, res) {
  try {
    const user = await User.findById(req.user._id).select("+twoFactorPendingSecret");
    if (user.twoFactorEnabled) {
      return res.status(400).json({ message: "Two-factor authentication is already on" });
    }
    if (!user.twoFactorPendingSecret) {
      return res.status(400).json({ message: "Start the setup first" });
    }

    const secret = decrypt(user.twoFactorPendingSecret);
    const step = verifyCode(secret, typeof req.body.code === "string" ? req.body.code.trim() : "");
    if (step === null) {
      return res.status(400).json({ message: "Invalid code. Check the time on your phone and try again." });
    }

    const backupCodes = generateBackupCodes();
    user.twoFactorEnabled = true;
    user.twoFactorSecret = user.twoFactorPendingSecret;
    user.twoFactorPendingSecret = undefined;
    user.twoFactorBackupCodes = backupCodes.map((code) => sha256(normalizeBackupCode(code)));
    user.twoFactorLastStep = step;
    await user.save();

    res.json({ user: publicUser(user), backupCodes });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}

// POST /api/auth/2fa/disable  (logged in)
// Needs the password and a current code (or a backup code), so someone using an unlocked
// computer can't turn it off.
export async function disableTwoFactor(req, res) {
  try {
    const { password, code } = req.body;
    if (typeof password !== "string" || !password) {
      return res.status(400).json({ message: "Password and code are required" });
    }

    const user = await User.findById(req.user._id).select("+password +twoFactorSecret");
    if (!user.twoFactorEnabled) {
      return res.status(400).json({ message: "Two-factor authentication is already off" });
    }
    if (!(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Wrong password" });
    }
    if (!(await checkSecondFactor(user, code)).ok) {
      return res.status(401).json({ message: "Invalid code" });
    }

    await User.updateOne(
      { _id: user._id },
      {
        $set: { twoFactorEnabled: false },
        $unset: { twoFactorSecret: 1, twoFactorPendingSecret: 1, twoFactorBackupCodes: 1, twoFactorLastStep: 1 },
      }
    );
    res.json({ user: publicUser({ ...user.toObject(), twoFactorEnabled: false }) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}
