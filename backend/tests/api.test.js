// Tests for every API endpoint. Run with: npm test (from the backend folder)
// They use a separate database (agentic_hospital_test), so real data is never touched.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import mongoose from "mongoose";

process.env.MONGO_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/agentic_hospital_test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const { default: app } = await import("../src/app.js");
const { connectDB } = await import("../src/config/db.js");
const { default: User } = await import("../src/models/User.js");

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
async function loginAs(email) {
  const res = await call("POST", "/api/auth/login", { body: { email, password: "password123" } });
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
      body: { name: "New Patient", email: "New@Test.com", password: "secret1", role: "patient" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.user.email, "new@test.com"); // saved in lowercase
    assert.equal(res.data.user.password, undefined);
    assert.ok(res.cookie.startsWith("token="));
  });

  test("stores the password as a bcrypt hash", async () => {
    const user = await User.findOne({ email: "new@test.com" });
    assert.notEqual(user.password, "secret1");
    assert.match(user.password, /^\$2[aby]\$10\$/);
  });

  test("rejects missing fields (400)", async () => {
    const res = await call("POST", "/api/auth/register", { body: { email: "a@test.com" } });
    assert.equal(res.status, 400);
  });

  test("rejects a password shorter than 6 characters (400)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "A", email: "a@test.com", password: "123", role: "patient" },
    });
    assert.equal(res.status, 400);
  });

  test("refuses to register an admin (400)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "Hacker", email: "hacker@test.com", password: "secret1", role: "admin" },
    });
    assert.equal(res.status, 400);
  });

  test("refuses an email that is already registered (409)", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "Copy", email: "patient@test.com", password: "secret1", role: "patient" },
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
