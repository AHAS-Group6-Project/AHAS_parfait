import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { connectDB } from "./config/db.js";
import { listSpecialties } from "./controllers/user.controller.js";
import appointmentRoutes from "./routes/appointment.routes.js";
import assistantRoutes from "./routes/assistant.routes.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";

// The Express app. It is used in two places:
// - server.js runs it on your computer (npm run dev:api)
// - api/index.js runs it on Vercel
const app = express();

// On Vercel, requests arrive through Vercel's proxy. This lets Express see the visitor's real
// address, which the login rate limiter needs.
app.set("trust proxy", 1);

app.use(helmet()); // adds security headers to every answer (see the walkthrough, Part 12)
app.use(express.json({ limit: "10kb" })); // reads JSON from req.body, and refuses huge bodies
app.use(cookieParser()); // lets us read cookies from req.cookies

// Never let the browser (or a proxy) keep a copy of API answers: they can contain personal data.
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Quick checks that the backend is running. Open them in the browser:
// http://localhost:5000/  and  http://localhost:5000/api/health
app.get("/", (req, res) => {
  res.json({ message: "CHAS API is running", health: "/api/health" });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Make sure the database is connected before handling any request.
// (On Vercel the server can start fresh for a request, so we check every time.)
app.use(async (req, res, next) => {
  await connectDB();
  next();
});

// All auth routes start with /api/auth (e.g. /api/auth/login).
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/assistant", assistantRoutes);
app.get("/api/specialties", listSpecialties);

export default app;
