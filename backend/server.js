const dns = require("node:dns");

dns.setServers(["8.8.8.8", "1.1.1.1"]);
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");

// Models
const User = require("./models/user");
const Settings = require("./models/settings");

// Routes
const studentRoutes = require("./routes/studentRoutes");
const courseRoutes = require("./routes/courseRoutes");
const semesterRoutes = require("./routes/semesterRoutes");
const enrollmentRoutes = require("./routes/enrollmentRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const examinationRoutes = require("./routes/examinationRoutes");
const examinationResultRoutes = require("./routes/examinationResultRoutes");
const twinRoutes = require("./routes/twinRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const recommendationRoutes = require("./routes/recommendationRoutes");
const simulatorRoutes = require("./routes/simulatorRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const settingsRoutes = require("./routes/settingsRoutes");

// Initialize Express
const app = express();

// ==========================================
// 1. GLOBAL MIDDLEWARE
// ==========================================

app.use(cors());

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

// ==========================================
// 2. HEALTH CHECK ROUTE
// ==========================================

// This route does not require MongoDB.
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Student Digital Twin System API is running!",
  });
});

// ==========================================
// 3. DATABASE & APPLICATION INITIALIZATION
// ==========================================

let initializationPromise = null;

const initializeApp = () => {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      // Connect MongoDB
      await connectDB();

      console.log("Initializing application...");

      // Check existing administrator
      const existingAdmin = await User.findOne({
        role: "SUPER_ADMIN",
      });

      // Create administrator only if one does not exist
      if (!existingAdmin) {
        if (!process.env.ADMIN_INITIAL_PASSWORD) {
          throw new Error(
            "ADMIN_INITIAL_PASSWORD is missing from environment variables",
          );
        }

        await User.create({
          name: "System Administrator",
          email: "admin@qau.edu.pk",
          password: process.env.ADMIN_INITIAL_PASSWORD,
          role: "SUPER_ADMIN",
          department: "Administration",
          status: "ACTIVE",
        });

        console.log("Initial super-admin account created.");
      }

      // Initialize application settings
      const existingSettings = await Settings.findOne();

      if (!existingSettings) {
        await Settings.create({});
        console.log("Default settings created.");
      }

      console.log("Application initialized successfully.");
    })().catch((error) => {
      // Allow a later request to retry initialization
      initializationPromise = null;

      console.error("Application initialization failed:", error);

      throw error;
    });
  }

  return initializationPromise;
};

// ==========================================
// 4. DATABASE INITIALIZATION MIDDLEWARE
// ==========================================

app.use(async (req, res, next) => {
  try {
    await initializeApp();
    next();
  } catch (error) {
    next(error);
  }
});

// ==========================================
// 5. API ROUTES
// ==========================================

app.use("/api/students", studentRoutes);

app.use("/api/courses", courseRoutes);

app.use("/api/semesters", semesterRoutes);

app.use("/api/enrollments", enrollmentRoutes);

app.use("/api/attendance", attendanceRoutes);

app.use("/api/examinations", examinationRoutes);

app.use("/api/results", examinationResultRoutes);

app.use("/api/twin", twinRoutes);

app.use("/api/analytics", analyticsRoutes);

app.use("/api/recommendations", recommendationRoutes);

app.use("/api/simulator", simulatorRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/users", userRoutes);

app.use("/api/settings", settingsRoutes);

// ==========================================
// 6. 404 HANDLER
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
    path: req.originalUrl,
  });
});

// ==========================================
// 7. GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error("API Error:", err);

  if (res.headersSent) {
    return next(err);
  }

  res.status(err.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message,
  });
});

// ==========================================
// 8. LOCAL DEVELOPMENT SERVER
// ==========================================

// Vercel imports the Express app.
// Local development starts its own HTTP server.

if (require.main === module) {
  const PORT = process.env.PORT || 5000;

  initializeApp()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Student Digital Twin API running on port ${PORT}`);
      });
    })
    .catch((error) => {
      console.error("Server startup failed:", error);
      process.exitCode = 1;
    });
}

// ==========================================
// 9. EXPORT EXPRESS APPLICATION FOR VERCEL
// ==========================================

module.exports = app;
