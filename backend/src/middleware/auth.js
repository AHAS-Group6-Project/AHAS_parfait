import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Protects a route: only lets the request through if the user is logged in.
export async function requireAuth(req, res, next) {
  // 1. Read the token from the cookie that was set at login.
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ message: "Not logged in" });
  }

  try {
    // 2. Check the token was signed by us and has not expired.
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Load the user from the database (without the password).
    const user = await User.findById(payload.id).select("-password");
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    // 4. Attach the user to the request so the next function can use it.
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired session" });
  }
}
