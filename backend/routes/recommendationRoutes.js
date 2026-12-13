const express = require("express");
const { getRecommendations } = require("../controllers/recommendationController");

const router = express.Router();

router.get("/:studentId", getRecommendations);
router.post("/:studentId/generate", getRecommendations);

module.exports = router;
