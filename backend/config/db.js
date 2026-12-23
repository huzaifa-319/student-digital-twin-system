const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    // Check if MongoDB is already connected
    if (mongoose.connection.readyState === 1) {
      console.log("MongoDB already connected!");
      return;
    }

    // Check environment variable
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing from environment variables");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB Connected Successfully!");
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);

    // Let the calling serverless handler handle the error
    throw error;
  }
};

module.exports = connectDB;
