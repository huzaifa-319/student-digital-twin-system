const express = require("express");
const { authenticate, authorize } = require("../middleware/auth");
const {
    getOverview,
    getEnrollmentAnalytics,
    getAttendanceAnalytics,
    getExaminationAnalytics,
    getAcademicPerformanceAnalytics,
    getRiskDistribution,
    getRecentActivity
} = require("../controllers/analyticsController");

const router = express.Router();

router.get("/overview", getOverview);
router.get("/enrollments", getEnrollmentAnalytics);
router.get("/attendance", getAttendanceAnalytics);
router.get("/examinations", getExaminationAnalytics);
router.get("/performance", getAcademicPerformanceAnalytics);
router.get("/risk-distribution", authenticate, authorize("SUPER_ADMIN", "ADMIN", "FACULTY"), getRiskDistribution);
router.get("/activity", authenticate, authorize("SUPER_ADMIN", "ADMIN", "FACULTY"), getRecentActivity);

module.exports = router;
