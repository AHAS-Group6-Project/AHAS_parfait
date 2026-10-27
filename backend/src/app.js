import cookieParser from "cookie-parser";
import express from "express";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";

// The Express app. It is used in two places:
// - server.js runs it on your computer (npm run dev:api)
// - api/index.js runs it on Vercel
const app = express();

app.use(express.json()); // lets us read JSON from req.body
app.use(cookieParser()); // lets us read cookies from req.cookies

// Make sure the database is connected before handling any request.
// (On Vercel the server can start fresh for a request, so we check every time.)
app.use(async (req, res, next) => {
  await connectDB();
  next();
});

// All auth routes start with /api/auth (e.g. /api/auth/login).
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);

export default app;
