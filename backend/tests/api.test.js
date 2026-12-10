// Tests for every API endpoint. Run with: npm test (from the backend folder)
// They use a separate database (agentic_hospital_test), so real data is never touched.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import mongoose from "mongoose";

process.env.MONGO_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/agentic_hospital_test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.NODE_ENV = "test"; // turns off the login attempt limiter (the tests log in many times)

const { default: app } = await import("../src/app.js");
const { connectDB } = await import("../src/config/db.js");
const { default: User } = await import("../src/models/User.js");
const { sentEmails } = await import("../src/services/mailer.js"); // emails "sent" during the tests
const { generateCode, currentStep } = await import("../src/services/totp.js");

let server;
let baseUrl;

// Send a request to our API. Returns the status, the JSON body and the login cookie (if any).
async function call(method, path, { body, cookie } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(baseUrl + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  return {
    status: res.status,
    data: await res.json(),
    cookie: setCookie ? setCookie.split(";")[0] : null, // keep only "token=..."
  };
}

// Log in and return the cookie, to make requests as that user.
async function loginAs(email, password = "password123") {
  const res = await call("POST", "/api/auth/login", { body: { email, password } });
  return res.cookie;
}

before(async () => {
  await connectDB();
  await User.deleteMany({}); // start from an empty test database
  await User.create({ name: "Admin", email: "admin@test.com", password: "password123", role: "admin" });
  await User.create({ name: "Dr. Test", email: "doctor@test.com", password: "password123", role: "doctor" });
  await User.create({ name: "Patient", email: "patient@test.com", password: "password123", role: "patient" });

  server = app.listen(0); // 0 = any free port
  baseUrl = "http://localhost:" + server.address().port;
});

after(async () => {
  server.close();
  await mongoose.connection.dropDatabase(); // delete the test database
  await mongoose.disconnect();
});

describe("GET /api/health", () => {
  test("says the backend is running", async () => {
    const res = await call("GET", "/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.status, "ok");
  });
});

describe("POST /api/auth/register", () => {
  test("creates an account, logs in, and never returns the password", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "New Patient", email: "New@Test.com", password: "secret12", role: "patient" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.user.email, "new@test.com"); // saved in lowercase
    assert.equal(res.data.user.password, undefined);
    assert.ok(res.cookie.startsWith("token="));
  });

  test("stores the password as a bcrypt hash", async () => {
    const user = await User.findOne({ email: "new@test.com" });
    assert.notEqual(user.password, "secret12");
    assert.match(user.password, /^\$2[aby]\$10\$/);
  });

  test("rejects missing fields (400)", async () => {
    const res = await call("POST", "/api/auth/register", { body: { email: "a@test.com" } });
    assert.equal(res.status, 400);
  });

  test("rejects a password shorter than 8 characters (400)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "A", email: "a@test.com", password: "abc1234", role: "patient" },
    });
    assert.equal(res.status, 400);
  });

  test("rejects a password without a number (400)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "A", email: "a@test.com", password: "onlyletters", role: "patient" },
    });
    assert.equal(res.status, 400);
  });

  test("rejects an invalid email (400)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "A", email: "not-an-email", password: "secret12", role: "patient" },
    });
    assert.equal(res.status, 400);
  });

  test("refuses to register an admin (400)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "Hacker", email: "hacker@test.com", password: "secret12", role: "admin" },
    });
    assert.equal(res.status, 400);
  });

  test("refuses an email that is already registered (409)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "Copy", email: "patient@test.com", password: "secret12", role: "patient" },
    });
    assert.equal(res.status, 409);
  });
});

describe("POST /api/auth/login", () => {
  test("logs in with the right password and sets an httpOnly cookie", async () => {
    const res = await fetch(baseUrl + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "patient@test.com", password: "password123" }),
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get("set-cookie"), /HttpOnly/);
  });

  test("rejects a wrong password (401)", async () => {
    const res = await call("POST", "/api/auth/login", { body: { email: "patient@test.com", password: "wrong" } });
    assert.equal(res.status, 401);
    assert.equal(res.data.message, "Invalid email or password");
  });

  test("gives the same message for an unknown email (401)", async () => {
    const res = await call("POST", "/api/auth/login", { body: { email: "nobody@test.com", password: "wrong" } });
    assert.equal(res.status, 401);
    assert.equal(res.data.message, "Invalid email or password");
  });

  test("refuses a database command instead of an email (NoSQL injection, 400)", async () => {
    const res = await call("POST", "/api/auth/login", { body: { email: { $ne: "" }, password: { $ne: "" } } });
    assert.equal(res.status, 400);
  });

  test("sends security headers and forbids caching", async () => {
    const res = await fetch(baseUrl + "/api/health");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("cache-control"), "no-store");
  });
});

describe("GET /api/auth/me", () => {
  test("refuses a visitor who is not logged in (401)", async () => {
    const res = await call("GET", "/api/auth/me");
    assert.equal(res.status, 401);
  });

  test("refuses a fake token (401)", async () => {
    const res = await call("GET", "/api/auth/me", { cookie: "token=fake.token.value" });
    assert.equal(res.status, 401);
  });

  test("returns the logged-in user", async () => {
    const cookie = await loginAs("doctor@test.com");
    const res = await call("GET", "/api/auth/me", { cookie });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.role, "doctor");
  });
});

describe("POST /api/auth/logout", () => {
  test("clears the cookie", async () => {
    const cookie = await loginAs("patient@test.com");
    const res = await call("POST", "/api/auth/logout", { cookie });
    assert.equal(res.status, 200);
    assert.equal(res.cookie, "token="); // the server sends back an empty token
  });
});

describe("GET /api/users (admin only)", () => {
  test("refuses a visitor who is not logged in (401)", async () => {
    const res = await call("GET", "/api/users");
    assert.equal(res.status, 401);
  });

  test("refuses a patient (403)", async () => {
    const res = await call("GET", "/api/users", { cookie: await loginAs("patient@test.com") });
    assert.equal(res.status, 403);
  });

  test("refuses a doctor (403)", async () => {
    const res = await call("GET", "/api/users", { cookie: await loginAs("doctor@test.com") });
    assert.equal(res.status, 403);
  });

  test("gives an admin every user, without passwords", async () => {
    const res = await call("GET", "/api/users", { cookie: await loginAs("admin@test.com") });
    assert.equal(res.status, 200);
    assert.equal(res.data.users.length, 4); // 3 created at the start + 1 registered in the tests
    for (const user of res.data.users) assert.equal(user.password, undefined);
  });
});

describe("GET /api/users/doctors", () => {
  test("refuses a visitor who is not logged in (401)", async () => {
    const res = await call("GET", "/api/users/doctors");
    assert.equal(res.status, 401);
  });

  test("gives a logged-in patient the list of doctors", async () => {
    const res = await call("GET", "/api/users/doctors", { cookie: await loginAs("patient@test.com") });
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.data.doctors.map((d) => d.name),
      ["Dr. Test"]
    );
  });
});

// ---------------------------------------------------------------------------
// Specialties, assistant, appointments and user management
// ---------------------------------------------------------------------------

// The date "days" days from today, as "YYYY-MM-DD".
function inDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

describe("GET /api/specialties", () => {
  test("lists the specialties (no login needed)", async () => {
    const res = await call("GET", "/api/specialties");
    assert.equal(res.status, 200);
    assert.ok(res.data.specialties.includes("Cardiology"));
  });
});

describe("Registering a doctor", () => {
  test("requires a specialty (400)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "Dr. No Specialty", email: "nospec@test.com", password: "secret12", role: "doctor" },
    });
    assert.equal(res.status, 400);
  });

  test("saves the specialty", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "Dr. Heart", email: "heart@test.com", password: "secret12", role: "doctor", specialty: "Cardiology" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.user.specialty, "Cardiology");
    assert.equal(res.data.user.approved, false); // waits for an admin
  });

  test("is hidden from patients and can't be booked until an admin approves them", async () => {
    const patient = await loginAs("patient@test.com");
    const list = await call("GET", "/api/users/doctors", { cookie: patient });
    assert.ok(!list.data.doctors.some((d) => d.name === "Dr. Heart"));

    const heart = await User.findOne({ email: "heart@test.com" });
    const booking = await call("POST", "/api/appointments", {
      cookie: patient,
      body: { doctorId: heart._id, date: inDays(4), time: "10:00", reason: "Check-up" },
    });
    assert.equal(booking.status, 404);

    // Admins see pending doctors, so they can approve them.
    const adminList = await call("GET", "/api/users/doctors", { cookie: await loginAs("admin@test.com") });
    assert.ok(adminList.data.doctors.some((d) => d.name === "Dr. Heart" && d.approved === false));
  });

  test("an admin approves the doctor, who is told by email", async () => {
    const heart = await User.findOne({ email: "heart@test.com" });
    const res = await call("PATCH", `/api/users/${heart._id}`, {
      cookie: await loginAs("admin@test.com"),
      body: { approved: true },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.approved, true);
    assert.ok(sentEmails.some((m) => m.to === "heart@test.com" && /approved/.test(m.subject)));

    const list = await call("GET", "/api/users/doctors", { cookie: await loginAs("patient@test.com") });
    assert.ok(list.data.doctors.some((d) => d.name === "Dr. Heart"));
  });
});

describe("POST /api/assistant/triage", () => {
  test("refuses a visitor who is not logged in (401)", async () => {
    const res = await call("POST", "/api/assistant/triage", { body: { message: "headache" } });
    assert.equal(res.status, 401);
  });

  test("requires a description (400)", async () => {
    const res = await call("POST", "/api/assistant/triage", {
      cookie: await loginAs("patient@test.com"),
      body: { message: "  " },
    });
    assert.equal(res.status, 400);
  });

  test("suggests Cardiology and its doctors for heart symptoms", async () => {
    const res = await call("POST", "/api/assistant/triage", {
      cookie: await loginAs("patient@test.com"),
      body: { message: "I feel palpitations and my chest is tight" },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.specialty, "Cardiology");
    assert.equal(res.data.urgent, false);
    assert.deepEqual(
      res.data.doctors.map((d) => d.name),
      ["Dr. Heart"]
    );
  });

  test("flags emergencies", async () => {
    const res = await call("POST", "/api/assistant/triage", {
      cookie: await loginAs("patient@test.com"),
      body: { message: "My father has severe chest pain and difficulty breathing" },
    });
    assert.equal(res.data.urgent, true);
  });
});

describe("Appointments", () => {
  let doctorId;
  let appointmentId;
  const date = inDays(2);

  before(async () => {
    const doctor = await User.findOne({ email: "doctor@test.com" });
    doctorId = doctor._id.toString();
  });

  test("a patient books an appointment (201, pending)", async () => {
    const res = await call("POST", "/api/appointments", {
      cookie: await loginAs("patient@test.com"),
      body: { doctorId, date, time: "10:00", reason: "Check-up" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.appointment.status, "pending");
    assert.equal(res.data.appointment.doctor.name, "Dr. Test");
    appointmentId = res.data.appointment._id;
  });

  test("the booked time is no longer available", async () => {
    const res = await call("GET", `/api/appointments/slots?doctor=${doctorId}&date=${date}`, {
      cookie: await loginAs("patient@test.com"),
    });
    assert.equal(res.status, 200);
    const slot = res.data.slots.find((s) => s.time === "10:00");
    assert.equal(slot.available, false);
  });

  test("the same time can't be booked twice (409)", async () => {
    // new@test.com registered itself: confirm its email so it is allowed to book.
    await User.updateOne({ email: "new@test.com" }, { $set: { emailVerified: true } });
    const res = await call("POST", "/api/appointments", {
      cookie: await loginAs("new@test.com", "secret12"),
      body: { doctorId, date, time: "10:00", reason: "Another visit" },
    });
    assert.equal(res.status, 409);
  });

  test("a date in the past is refused (400)", async () => {
    const res = await call("POST", "/api/appointments", {
      cookie: await loginAs("patient@test.com"),
      body: { doctorId, date: inDays(-1), time: "11:00", reason: "Too late" },
    });
    assert.equal(res.status, 400);
  });

  test("a doctor can't book (403)", async () => {
    const res = await call("POST", "/api/appointments", {
      cookie: await loginAs("doctor@test.com"),
      body: { doctorId, date, time: "11:00", reason: "Not allowed" },
    });
    assert.equal(res.status, 403);
  });

  test("each role sees the right appointments", async () => {
    const asPatient = await call("GET", "/api/appointments", { cookie: await loginAs("patient@test.com") });
    const asDoctor = await call("GET", "/api/appointments", { cookie: await loginAs("doctor@test.com") });
    const asOther = await call("GET", "/api/appointments", { cookie: await loginAs("new@test.com", "secret12") });
    const asAdmin = await call("GET", "/api/appointments", { cookie: await loginAs("admin@test.com") });
    assert.equal(asPatient.data.appointments.length, 1);
    assert.equal(asDoctor.data.appointments.length, 1);
    assert.equal(asOther.data.appointments.length, 0);
    assert.equal(asAdmin.data.appointments.length, 1);
  });

  test("a patient can't confirm (403)", async () => {
    const res = await call("PATCH", `/api/appointments/${appointmentId}/status`, {
      cookie: await loginAs("patient@test.com"),
      body: { status: "confirmed" },
    });
    assert.equal(res.status, 403);
  });

  test("another doctor can't touch it (403)", async () => {
    const res = await call("PATCH", `/api/appointments/${appointmentId}/status`, {
      cookie: await loginAs("heart@test.com", "secret12"),
      body: { status: "confirmed" },
    });
    assert.equal(res.status, 403);
  });

  test("the doctor confirms, then completes with notes", async () => {
    const cookie = await loginAs("doctor@test.com");
    const confirmed = await call("PATCH", `/api/appointments/${appointmentId}/status`, {
      cookie,
      body: { status: "confirmed" },
    });
    assert.equal(confirmed.data.appointment.status, "confirmed");

    const completed = await call("PATCH", `/api/appointments/${appointmentId}/status`, {
      cookie,
      body: { status: "completed", notes: "All good" },
    });
    assert.equal(completed.data.appointment.status, "completed");
    assert.equal(completed.data.appointment.notes, "All good");
  });

  test("a closed appointment can't be changed (400)", async () => {
    const res = await call("PATCH", `/api/appointments/${appointmentId}/status`, {
      cookie: await loginAs("patient@test.com"),
      body: { status: "cancelled" },
    });
    assert.equal(res.status, 400);
  });

  test("a patient cancels, and the time becomes free again", async () => {
    const cookie = await loginAs("patient@test.com");
    const booked = await call("POST", "/api/appointments", {
      cookie,
      body: { doctorId, date, time: "14:00", reason: "Follow-up" },
    });
    const cancelled = await call("PATCH", `/api/appointments/${booked.data.appointment._id}/status`, {
      cookie,
      body: { status: "cancelled" },
    });
    assert.equal(cancelled.data.appointment.status, "cancelled");

    const slots = await call("GET", `/api/appointments/slots?doctor=${doctorId}&date=${date}`, { cookie });
    assert.equal(slots.data.slots.find((s) => s.time === "14:00").available, true);
  });
});

describe("User management (admin)", () => {
  test("a patient can't create users (403)", async () => {
    const res = await call("POST", "/api/users", {
      cookie: await loginAs("patient@test.com"),
      body: { name: "X", email: "x@test.com", password: "secret12", role: "admin" },
    });
    assert.equal(res.status, 403);
  });

  test("an admin creates a doctor", async () => {
    const res = await call("POST", "/api/users", {
      cookie: await loginAs("admin@test.com"),
      body: { name: "Dr. Skin", email: "skin@test.com", password: "secret12", role: "doctor", specialty: "Dermatology" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.user.specialty, "Dermatology");
  });

  test("an admin can't delete their own account (400)", async () => {
    const admin = await User.findOne({ email: "admin@test.com" });
    const res = await call("DELETE", `/api/users/${admin._id}`, { cookie: await loginAs("admin@test.com") });
    assert.equal(res.status, 400);
  });

  test("an admin deletes a user and their appointments", async () => {
    const patient = await User.findOne({ email: "patient@test.com" });
    const res = await call("DELETE", `/api/users/${patient._id}`, { cookie: await loginAs("admin@test.com") });
    assert.equal(res.status, 200);

    const left = await call("GET", "/api/appointments", { cookie: await loginAs("admin@test.com") });
    assert.equal(left.data.appointments.length, 0);
  });
});

// ---------------------------------------------------------------------------
// Password recovery and two-factor authentication
// ---------------------------------------------------------------------------

// Sends a request and returns every cookie the server set, by name (e.g. cookies.token).
async function callWithCookies(method, path, { body, cookie } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(baseUrl + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const cookies = {};
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(";");
    cookies[pair.slice(0, pair.indexOf("="))] = pair;
  }
  return { status: res.status, data: await res.json(), cookies };
}

// The reset token from the last email sent to an address.
function lastResetToken(email) {
  const mail = sentEmails.filter((m) => m.to === email).at(-1);
  return mail?.text.match(/reset-password\?token=([a-f0-9]+)/)?.[1];
}

describe("TOTP codes", () => {
  test("match the official test vector (RFC 6238)", () => {
    // Secret "12345678901234567890" in base32; at 59 seconds the 8-digit code is 94287082.
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    assert.equal(generateCode(secret, currentStep(59 * 1000)), "287082");
  });
});

describe("Password recovery", () => {
  before(async () => {
    await User.create({ name: "Forgetful", email: "forgetful@test.com", password: "password123", role: "patient" });
  });

  test("rejects an invalid email (400)", async () => {
    const res = await call("POST", "/api/auth/forgot-password", { body: { email: { $ne: "" } } });
    assert.equal(res.status, 400);
  });

  test("gives the same answer for an unknown email, and sends nothing", async () => {
    const before = sentEmails.length;
    const unknown = await call("POST", "/api/auth/forgot-password", { body: { email: "nobody@test.com" } });
    const known = await call("POST", "/api/auth/forgot-password", { body: { email: "forgetful@test.com" } });
    assert.equal(unknown.status, 200);
    assert.equal(unknown.data.message, known.data.message);
    assert.equal(sentEmails.length, before + 1); // only the known email got a message
  });

  test("emails a link and stores only a hash of the token", async () => {
    await call("POST", "/api/auth/forgot-password", { body: { email: "Forgetful@Test.com" } });
    const token = lastResetToken("forgetful@test.com");
    assert.match(token, /^[a-f0-9]{64}$/);

    const user = await User.findOne({ email: "forgetful@test.com" }).select("+passwordResetTokenHash");
    assert.ok(user.passwordResetTokenHash);
    assert.notEqual(user.passwordResetTokenHash, token);
  });

  test("refuses a wrong token (400)", async () => {
    const res = await call("POST", "/api/auth/reset-password", { body: { token: "a".repeat(64), password: "newpass123" } });
    assert.equal(res.status, 400);
  });

  test("refuses a weak new password (400)", async () => {
    const token = lastResetToken("forgetful@test.com");
    const res = await call("POST", "/api/auth/reset-password", { body: { token, password: "short" } });
    assert.equal(res.status, 400);
  });

  test("changes the password, logs out other devices, and works only once", async () => {
    const oldSession = await loginAs("forgetful@test.com");
    // Tokens are timed to the second: make sure the reset happens in a later second.
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const token = lastResetToken("forgetful@test.com");
    const res = await call("POST", "/api/auth/reset-password", { body: { token, password: "newpass123" } });
    assert.equal(res.status, 200);

    assert.equal((await call("GET", "/api/auth/me", { cookie: oldSession })).status, 401);
    const oldPassword = await call("POST", "/api/auth/login", { body: { email: "forgetful@test.com", password: "password123" } });
    assert.equal(oldPassword.status, 401);
    const newPassword = await call("POST", "/api/auth/login", { body: { email: "forgetful@test.com", password: "newpass123" } });
    assert.equal(newPassword.status, 200);
    assert.equal((await call("GET", "/api/auth/me", { cookie: newPassword.cookie })).status, 200);

    const again = await call("POST", "/api/auth/reset-password", { body: { token, password: "another123" } });
    assert.equal(again.status, 400);

    const user = await User.findOne({ email: "forgetful@test.com" }).select("+passwordResetTokenHash +passwordResetExpires");
    assert.equal(user.passwordResetTokenHash, undefined);
    assert.equal(user.passwordResetExpires, undefined);
  });

  test("refuses an expired link (400)", async () => {
    await call("POST", "/api/auth/forgot-password", { body: { email: "forgetful@test.com" } });
    const token = lastResetToken("forgetful@test.com");
    await User.updateOne({ email: "forgetful@test.com" }, { $set: { passwordResetExpires: new Date(Date.now() - 1000) } });
    const res = await call("POST", "/api/auth/reset-password", { body: { token, password: "another123" } });
    assert.equal(res.status, 400);
  });
});

describe("Two-factor authentication", () => {
  const email = "secure@test.com";
  let session; // login cookie of the user
  let secret;
  let backupCodes;

  before(async () => {
    await User.create({ name: "Secure User", email, password: "password123", role: "patient" });
    session = await loginAs(email);
  });

  test("setup requires a login (401)", async () => {
    const res = await call("POST", "/api/auth/2fa/setup");
    assert.equal(res.status, 401);
  });

  test("setup returns a QR code and a secret", async () => {
    const res = await call("POST", "/api/auth/2fa/setup", { cookie: session });
    assert.equal(res.status, 200);
    assert.match(res.data.qrCode, /^data:image\/png;base64,/);
    assert.match(res.data.secret, /^[A-Z2-7]{32}$/);
    assert.match(res.data.otpauthUrl, /^otpauth:\/\/totp\//);
    secret = res.data.secret;
  });

  test("refuses a wrong code when turning it on (400)", async () => {
    const res = await call("POST", "/api/auth/2fa/enable", { cookie: session, body: { code: "000000" } });
    assert.equal(res.status, 400);
  });

  test("turns on with a right code and returns 8 backup codes", async () => {
    const res = await call("POST", "/api/auth/2fa/enable", { cookie: session, body: { code: generateCode(secret) } });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.twoFactorEnabled, true);
    assert.equal(res.data.backupCodes.length, 8);
    backupCodes = res.data.backupCodes;
  });

  test("stores the secret encrypted and the backup codes hashed", async () => {
    const user = await User.findOne({ email }).select("+twoFactorSecret +twoFactorBackupCodes");
    assert.ok(user.twoFactorSecret);
    assert.ok(!user.twoFactorSecret.includes(secret));
    assert.ok(!user.twoFactorBackupCodes.includes(backupCodes[0]));
  });

  test("never sends the secrets to the admin's user list", async () => {
    const res = await call("GET", "/api/users", { cookie: await loginAs("admin@test.com") });
    const listed = res.data.users.find((u) => u.email === email);
    assert.equal(listed.twoFactorEnabled, true);
    assert.equal(listed.twoFactorSecret, undefined);
    assert.equal(listed.twoFactorBackupCodes, undefined);
  });

  test("the password alone no longer logs in", async () => {
    const res = await callWithCookies("POST", "/api/auth/login", { body: { email, password: "password123" } });
    assert.equal(res.status, 200);
    assert.equal(res.data.twoFactorRequired, true);
    assert.equal(res.data.user, undefined);
    assert.equal(res.cookies.token, undefined); // not logged in yet
    assert.ok(res.cookies.twoFactorTicket);

    // The half-way token is not a login: it can't be used as one.
    const ticketValue = res.cookies.twoFactorTicket.split("=")[1];
    assert.equal((await call("GET", "/api/auth/me", { cookie: "token=" + ticketValue })).status, 401);
  });

  test("the code step needs the password step first (401)", async () => {
    const res = await call("POST", "/api/auth/login/2fa", { body: { code: generateCode(secret) } });
    assert.equal(res.status, 401);
  });

  test("refuses a wrong code (401)", async () => {
    const login = await callWithCookies("POST", "/api/auth/login", { body: { email, password: "password123" } });
    const res = await call("POST", "/api/auth/login/2fa", { cookie: login.cookies.twoFactorTicket, body: { code: "000000" } });
    assert.equal(res.status, 401);
  });

  test("logs in with the right code, which then can't be used again", async () => {
    // The code used to turn 2FA on is spent, so use the next one (accepted for clock drift).
    const code = generateCode(secret, currentStep() + 1);

    const login = await callWithCookies("POST", "/api/auth/login", { body: { email, password: "password123" } });
    const res = await callWithCookies("POST", "/api/auth/login/2fa", { cookie: login.cookies.twoFactorTicket, body: { code } });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.email, email);
    assert.equal((await call("GET", "/api/auth/me", { cookie: res.cookies.token })).status, 200);

    const replay = await callWithCookies("POST", "/api/auth/login", { body: { email, password: "password123" } });
    const again = await call("POST", "/api/auth/login/2fa", { cookie: replay.cookies.twoFactorTicket, body: { code } });
    assert.equal(again.status, 401);
  });

  test("a backup code works once", async () => {
    const login = await callWithCookies("POST", "/api/auth/login", { body: { email, password: "password123" } });
    const res = await call("POST", "/api/auth/login/2fa", {
      cookie: login.cookies.twoFactorTicket,
      body: { code: backupCodes[0].toUpperCase() }, // case doesn't matter
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.backupCodesLeft, 7);

    const login2 = await callWithCookies("POST", "/api/auth/login", { body: { email, password: "password123" } });
    const again = await call("POST", "/api/auth/login/2fa", { cookie: login2.cookies.twoFactorTicket, body: { code: backupCodes[0] } });
    assert.equal(again.status, 401);
  });

  test("resetting the password does not turn 2FA off", async () => {
    await call("POST", "/api/auth/forgot-password", { body: { email } });
    const token = lastResetToken(email);
    await call("POST", "/api/auth/reset-password", { body: { token, password: "changed123" } });
    const res = await call("POST", "/api/auth/login", { body: { email, password: "changed123" } });
    assert.equal(res.data.twoFactorRequired, true);
  });

  test("turning it off needs the password and a code", async () => {
    const login = await callWithCookies("POST", "/api/auth/login", { body: { email, password: "changed123" } });
    const second = await callWithCookies("POST", "/api/auth/login/2fa", {
      cookie: login.cookies.twoFactorTicket,
      body: { code: backupCodes[1] },
    });
    const cookie = second.cookies.token;

    const wrongPassword = await call("POST", "/api/auth/2fa/disable", { cookie, body: { password: "wrong", code: backupCodes[2] } });
    assert.equal(wrongPassword.status, 401);
    const wrongCode = await call("POST", "/api/auth/2fa/disable", { cookie, body: { password: "changed123", code: "000000" } });
    assert.equal(wrongCode.status, 401);

    const res = await call("POST", "/api/auth/2fa/disable", { cookie, body: { password: "changed123", code: backupCodes[2] } });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.twoFactorEnabled, false);

    const plain = await call("POST", "/api/auth/login", { body: { email, password: "changed123" } });
    assert.equal(plain.data.user.email, email); // logged in with the password only
  });

  test("an admin can turn it off for a user who lost their phone", async () => {
    const user = await User.findOne({ email });
    await User.updateOne({ _id: user._id }, { $set: { twoFactorEnabled: true } });

    const doctor = await call("DELETE", `/api/users/${user._id}/2fa`, { cookie: await loginAs("doctor@test.com") });
    assert.equal(doctor.status, 403);

    const res = await call("DELETE", `/api/users/${user._id}/2fa`, { cookie: await loginAs("admin@test.com") });
    assert.equal(res.status, 200);
    const plain = await call("POST", "/api/auth/login", { body: { email, password: "changed123" } });
    assert.ok(plain.data.user);
  });
});

// ---------------------------------------------------------------------------
// Email verification, changing the password, and user management by admins
// ---------------------------------------------------------------------------

// The token from the last verification email sent to an address.
function lastVerifyToken(email) {
  const mail = sentEmails.filter((m) => m.to === email).at(-1);
  return mail?.text.match(/verify-email\?token=([a-f0-9]+)/)?.[1];
}

describe("Email verification", () => {
  const email = "fresh@test.com";
  let session;

  test("registering sends a confirmation link; the email starts unconfirmed", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "Fresh Patient", email, password: "password123", role: "patient" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.user.emailVerified, false);
    assert.match(lastVerifyToken(email), /^[a-f0-9]{64}$/);
    session = res.cookie;
  });

  test("an unconfirmed patient can't book (403)", async () => {
    const doctor = await User.findOne({ email: "doctor@test.com" });
    const res = await call("POST", "/api/appointments", {
      cookie: session,
      body: { doctorId: doctor._id, date: inDays(6), time: "13:00", reason: "Check-up" },
    });
    assert.equal(res.status, 403);
  });

  test("a new link can be requested, which replaces the old one", async () => {
    assert.equal((await call("POST", "/api/auth/resend-verification")).status, 401);
    const oldToken = lastVerifyToken(email);
    const res = await call("POST", "/api/auth/resend-verification", { cookie: session });
    assert.equal(res.status, 200);
    assert.notEqual(lastVerifyToken(email), oldToken);
    assert.equal((await call("POST", "/api/auth/verify-email", { body: { token: oldToken } })).status, 400);
  });

  test("refuses a wrong or expired link (400)", async () => {
    assert.equal((await call("POST", "/api/auth/verify-email", { body: { token: "b".repeat(64) } })).status, 400);
    assert.equal((await call("POST", "/api/auth/verify-email", { body: { token: { $ne: "" } } })).status, 400);

    await User.updateOne({ email }, { $set: { emailVerificationExpires: new Date(Date.now() - 1000) } });
    const expired = await call("POST", "/api/auth/verify-email", { body: { token: lastVerifyToken(email) } });
    assert.equal(expired.status, 400);
    await User.updateOne({ email }, { $set: { emailVerificationExpires: new Date(Date.now() + 60_000) } });
  });

  test("the link confirms the email once, and then booking works", async () => {
    const token = lastVerifyToken(email);
    const res = await call("POST", "/api/auth/verify-email", { body: { token } });
    assert.equal(res.status, 200);
    assert.equal((await call("POST", "/api/auth/verify-email", { body: { token } })).status, 400);

    const me = await call("GET", "/api/auth/me", { cookie: session });
    assert.equal(me.data.user.emailVerified, true);
    assert.equal((await call("POST", "/api/auth/resend-verification", { cookie: session })).status, 400);

    const doctor = await User.findOne({ email: "doctor@test.com" });
    const booking = await call("POST", "/api/appointments", {
      cookie: session,
      body: { doctorId: doctor._id, date: inDays(6), time: "13:00", reason: "Check-up" },
    });
    assert.equal(booking.status, 201);
  });
});

describe("POST /api/auth/change-password", () => {
  const email = "changer@test.com";

  before(async () => {
    await User.create({ name: "Changer", email, password: "password123", role: "patient" });
  });

  test("requires a login (401)", async () => {
    const res = await call("POST", "/api/auth/change-password", {
      body: { currentPassword: "password123", newPassword: "newpass123" },
    });
    assert.equal(res.status, 401);
  });

  test("refuses a wrong current password (401), a weak one (400) or the same one (400)", async () => {
    const cookie = await loginAs(email);
    const body = (currentPassword, newPassword) => ({ cookie, body: { currentPassword, newPassword } });
    assert.equal((await call("POST", "/api/auth/change-password", body("wrong", "newpass123"))).status, 401);
    assert.equal((await call("POST", "/api/auth/change-password", body("password123", "short"))).status, 400);
    assert.equal((await call("POST", "/api/auth/change-password", body("password123", "password123"))).status, 400);
  });

  test("changes it, keeps this device logged in, and logs out the others", async () => {
    const thisDevice = await loginAs(email);
    const otherDevice = await loginAs(email);
    await new Promise((resolve) => setTimeout(resolve, 1100)); // tokens are timed to the second

    const res = await call("POST", "/api/auth/change-password", {
      cookie: thisDevice,
      body: { currentPassword: "password123", newPassword: "newpass123" },
    });
    assert.equal(res.status, 200);
    assert.ok(res.cookie.startsWith("token=")); // a fresh token for this device

    assert.equal((await call("GET", "/api/auth/me", { cookie: res.cookie })).status, 200);
    assert.equal((await call("GET", "/api/auth/me", { cookie: otherDevice })).status, 401);
    assert.equal((await call("POST", "/api/auth/login", { body: { email, password: "password123" } })).status, 401);
    assert.equal((await call("POST", "/api/auth/login", { body: { email, password: "newpass123" } })).status, 200);
    assert.ok(sentEmails.some((m) => m.to === email && /password was changed/.test(m.subject)));
  });
});

describe("PATCH /api/users/:id (admin user management)", () => {
  let admin;
  let target; // a patient the admin manages

  before(async () => {
    admin = await loginAs("admin@test.com");
    target = await User.create({ name: "Managed", email: "managed@test.com", password: "password123", role: "patient" });
  });

  test("only admins can use it (403)", async () => {
    const res = await call("PATCH", `/api/users/${target._id}`, {
      cookie: await loginAs("doctor@test.com"),
      body: { role: "admin" },
    });
    assert.equal(res.status, 403);
  });

  test("an admin can't change their own role or disable themselves (400)", async () => {
    const me = await User.findOne({ email: "admin@test.com" });
    assert.equal((await call("PATCH", `/api/users/${me._id}`, { cookie: admin, body: { role: "patient" } })).status, 400);
    assert.equal((await call("PATCH", `/api/users/${me._id}`, { cookie: admin, body: { disabled: true } })).status, 400);
  });

  test("refuses invalid values (400) and unknown users (404)", async () => {
    const patch = (body) => call("PATCH", `/api/users/${target._id}`, { cookie: admin, body });
    assert.equal((await patch({ role: "superuser" })).status, 400);
    assert.equal((await patch({ disabled: "yes" })).status, 400);
    assert.equal((await patch({ role: "doctor" })).status, 400); // a doctor needs a specialty
    const missing = await call("PATCH", `/api/users/${new mongoose.Types.ObjectId()}`, { cookie: admin, body: { disabled: true } });
    assert.equal(missing.status, 404);
  });

  test("changes a patient into a doctor (approved, visible to patients)", async () => {
    const res = await call("PATCH", `/api/users/${target._id}`, {
      cookie: admin,
      body: { role: "doctor", specialty: "Neurology" },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.role, "doctor");
    assert.equal(res.data.user.specialty, "Neurology");
    assert.equal(res.data.user.approved, true);

    const list = await call("GET", "/api/users/doctors?specialty=Neurology", { cookie: await loginAs("fresh@test.com") });
    assert.deepEqual(list.data.doctors.map((d) => d.name), ["Managed"]);
  });

  test("a doctor with upcoming appointments can't stop being a doctor (409)", async () => {
    const doctor = await User.findOne({ email: "doctor@test.com" }); // booked in "Email verification"
    const res = await call("PATCH", `/api/users/${doctor._id}`, { cookie: admin, body: { role: "patient" } });
    assert.equal(res.status, 409);
  });

  test("disabling logs the user out, blocks login, hides them, and stops reset emails", async () => {
    const session = await loginAs("managed@test.com");
    const res = await call("PATCH", `/api/users/${target._id}`, { cookie: admin, body: { disabled: true } });
    assert.equal(res.status, 200);
    assert.equal(res.data.user.disabled, true);

    assert.equal((await call("GET", "/api/auth/me", { cookie: session })).status, 401);
    const login = await call("POST", "/api/auth/login", { body: { email: "managed@test.com", password: "password123" } });
    assert.equal(login.status, 403);

    const list = await call("GET", "/api/users/doctors", { cookie: await loginAs("fresh@test.com") });
    assert.ok(!list.data.doctors.some((d) => d.name === "Managed"));

    const before = sentEmails.length;
    await call("POST", "/api/auth/forgot-password", { body: { email: "managed@test.com" } });
    assert.equal(sentEmails.length, before);
  });

  test("enabling the account again lets them log in", async () => {
    const res = await call("PATCH", `/api/users/${target._id}`, { cookie: admin, body: { disabled: false } });
    assert.equal(res.status, 200);
    const login = await call("POST", "/api/auth/login", { body: { email: "managed@test.com", password: "password123" } });
    assert.equal(login.status, 200);
  });
});
