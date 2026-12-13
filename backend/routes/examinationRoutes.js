const express = require("express");
const {
    createExamination,
    getExaminations,
    getExaminationById,
    updateExamination,
    deleteExamination,
    publishExamination,
    getExaminationStatistics
} = require("../controllers/examinationController");

const router = express.Router();

router.post("/", createExamination);
router.get("/", getExaminations);
router.get("/:id/statistics", getExaminationStatistics);
router.put("/:id/publish", publishExamination);
router.get("/:id", getExaminationById);
router.put("/:id", updateExamination);
router.delete("/:id", deleteExamination);

module.exports = router;
