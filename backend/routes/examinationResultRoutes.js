const express = require("express");
const {
    createResult,
    createBulkResults,
    updateResult,
    getResultsForExamination,
    getResultsForStudent,
    getResultById
} = require("../controllers/examinationController");

const router = express.Router();

router.post("/", createResult);
router.post("/bulk", createBulkResults);
router.get("/examination/:examId", getResultsForExamination);
router.get("/student/:studentId", getResultsForStudent);
router.get("/:id", getResultById);
router.put("/:id", updateResult);

module.exports = router;
