const express = require("express");
const {
    createAttendanceSession,
    getAttendanceSessions,
    getAttendanceSession,
    updateAttendanceSession,
    deleteAttendanceSession,
    markAttendance,
    updateAttendanceRecord,
    getAttendanceRecords,
    getStudentAttendanceHistory,
    getCourseAttendanceHistory,
    getStudentAttendanceSummary,
    getAttendanceReport
} = require("../controllers/attendanceController");

const router = express.Router();

router.post("/sessions", createAttendanceSession);
router.get("/sessions", getAttendanceSessions);
router.get("/sessions/:id", getAttendanceSession);
router.put("/sessions/:id", updateAttendanceSession);
router.delete("/sessions/:id", deleteAttendanceSession);
router.post("/sessions/:id/records", markAttendance);
router.put("/records/:id", updateAttendanceRecord);
router.get("/records", getAttendanceRecords);
router.get("/history/students/:studentId", getStudentAttendanceHistory);
router.get("/history/courses/:courseId", getCourseAttendanceHistory);
router.get("/summary/:studentId", getStudentAttendanceSummary);
router.get("/reports", getAttendanceReport);

module.exports = router;
