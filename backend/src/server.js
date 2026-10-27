import app from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = process.env.PORT || 5000;

// Connect to the database first, then start listening for requests.
await connectDB();
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
