const express = require("express");
const {
    getOverview,
    getEnrollmentAnalytics,
    getAttendanceAnalytics,
    getExaminationAnalytics,
    getAcademicPerformanceAnalytics
} = require("../controllers/analyticsController");

const router = express.Router();

router.get("/overview", getOverview);
router.get("/enrollments", getEnrollmentAnalytics);
router.get("/attendance", getAttendanceAnalytics);
router.get("/examinations", getExaminationAnalytics);
router.get("/performance", getAcademicPerformanceAnalytics);

module.exports = router;
