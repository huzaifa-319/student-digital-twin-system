const express = require("express");
const {
    getStudentTwin,
    getStudentAcademicProfile,
    getStudentCourses,
    getStudentPerformance,
    getStudentAttendance,
    getStudentHistory
} = require("../controllers/twinController");

const router = express.Router();

router.get("/:studentId/profile", getStudentAcademicProfile);
router.get("/:studentId/courses", getStudentCourses);
router.get("/:studentId/performance", getStudentPerformance);
router.get("/:studentId/attendance", getStudentAttendance);
router.get("/:studentId/history", getStudentHistory);
router.get("/:studentId", getStudentTwin);

module.exports = router;
