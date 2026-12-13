
const dns = require("node:dns");
const express = require("express");
const cors = require("cors");
require("dotenv").config();
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const connectDB = require("./config/db");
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

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Student Routes
app.use('/api/students', studentRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/semesters', semesterRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/examinations', examinationRoutes);
app.use('/api/results', examinationResultRoutes);
app.use('/api/twin', twinRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/simulator', simulatorRoutes);

// Home Route
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Student Digital Twin System API is running!"
    });
});

const PORT = process.env.PORT || 5000;

// Start Server
const startServer = async () => {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

startServer();
