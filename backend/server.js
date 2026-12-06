
const dns = require("node:dns");
const express = require("express");
const cors = require("cors");
require("dotenv").config();
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const connectDB = require("./config/db");
const studentRoutes = require("./routes/studentRoutes");
const courseRoutes = require("./routes/courseRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Student Routes
app.use('/api/students', studentRoutes);
app.use('/api/courses', courseRoutes);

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
