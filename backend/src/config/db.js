import mongoose from "mongoose";

// Connect to MongoDB using the address in the .env file.
export async function connectDB() {
  // readyState 1 means "already connected", so there is nothing to do.
  if (mongoose.connection.readyState === 1) return;

  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
}
