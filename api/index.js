// Vercel runs every file in the /api folder as a serverless function.
// We simply hand it our Express app, so the backend works the same as on our computer.
import app from "../backend/src/app.js";

export default app;
