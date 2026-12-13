const express = require("express");
const {
    createEnrollment,
    getAllEnrollments,
    getEnrollmentById,
    updateEnrollment,
    withdrawEnrollment,
    getEnrollmentsByStudent,
    getEnrollmentsByCourse,
    getEnrollmentsBySemester
} = require("../controllers/enrollmentController");

const router = express.Router();

router.post("/", createEnrollment);
router.get("/", getAllEnrollments);
router.get("/student/:studentId", getEnrollmentsByStudent);
router.get("/course/:courseId", getEnrollmentsByCourse);
router.get("/semester/:semesterId", getEnrollmentsBySemester);
router.get("/:id", getEnrollmentById);
router.put("/:id", updateEnrollment);
router.delete("/:id", withdrawEnrollment);

module.exports = router;
