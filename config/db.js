import mongoose from "mongoose";
import 'dotenv/config'; // Ensure environment variables are loaded if this file is run directly (best practice)

const connectDB = async () => {
  try {
    // The MONGO_URI is loaded from the .env file
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      family: 4
    });

    console.log("✅ MongoDB connected successfully");
  } catch (error) {
    // Log the detailed error message for server debugging
    console.error("❌ MongoDB connection failed:", error.message);

    // Continue without exiting - allow server to start even if DB fails initially
    console.log("⚠️ Server starting without database connection. Please check your MongoDB configuration.");
  }
};

export default connectDB;