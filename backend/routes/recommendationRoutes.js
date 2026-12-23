const express = require("express");
const { authenticate, authorize } = require("../middleware/auth");
const {
    listRecommendations,
    getRecommendation,
    getStudentRecommendations,
    generateStudentRecommendations,
    updateRecommendationStatus,
    deleteRecommendation,
    getLegacyRecommendations
} = require("../controllers/recommendationController");

const router = express.Router();

router.get("/", authenticate, authorize("SUPER_ADMIN", "ADMIN", "FACULTY"), listRecommendations);
router.get("/student/:studentId", authenticate, getStudentRecommendations);
router.post("/generate/:studentId", authenticate, authorize("SUPER_ADMIN", "ADMIN"), generateStudentRecommendations);
router.patch("/:id/status", authenticate, authorize("SUPER_ADMIN", "ADMIN"), updateRecommendationStatus);
router.delete("/:id", authenticate, authorize("SUPER_ADMIN", "ADMIN"), deleteRecommendation);
router.get("/details/:id", authenticate, getRecommendation);
// Existing integration compatibility
router.get("/:studentId", getLegacyRecommendations);
router.post("/:studentId/generate", getLegacyRecommendations);

module.exports = router;
