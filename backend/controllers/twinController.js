const mongoose = require("mongoose");
const { buildStudentTwin } = require("../services/studentTwinService");

const validateId = (id, res) => {
  if (mongoose.isObjectIdOrHexString(id)) return true;
  res.status(400).json({ success: false, message: "Invalid student ID." });
  return false;
};

const getTwinData = async (req, res, select = (twin) => twin) => {
  if (!validateId(req.params.studentId, res)) return;
  try {
    const twin = await buildStudentTwin(req.params.studentId);
    if (!twin) {
      return res
        .status(404)
        .json({ success: false, message: "Student not found." });
    }
    return res.status(200).json({ success: true, data: select(twin) });
  } catch (error) {
    console.error("DIGITAL TWIN ERROR:", error);
    if (error.name === "CastError" || error.name === "ValidationError") {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({
      success: false,
      message: "Unable to calculate student digital twin.",
    });
  }
};

const getStudentTwin = (req, res) => getTwinData(req, res);
const getStudentAcademicProfile = (req, res) =>
  getTwinData(req, res, (twin) => ({
    student: twin.student,
    academic: twin.academic,
    progress: twin.progress,
    risk: twin.risk,
  }));
const getStudentCourses = (req, res) =>
  getTwinData(req, res, (twin) => ({
    student: twin.student,
    courses: twin.currentCourses,
  }));
const getStudentPerformance = (req, res) =>
  getTwinData(req, res, (twin) => ({
    student: twin.student,
    examinations: twin.examinations,
    semesterPerformance: twin.academic.semesterPerformance,
    trend: twin.trend,
    risk: twin.risk,
  }));
const getStudentAttendance = (req, res) =>
  getTwinData(req, res, (twin) => ({
    student: twin.student,
    attendance: twin.attendance,
  }));
const getStudentHistory = (req, res) =>
  getTwinData(req, res, (twin) => ({
    student: twin.student,
    semesterPerformance: twin.academic.semesterPerformance,
    trend: twin.trend,
    publishedResults: twin.examinations.publishedResults,
  }));

module.exports = {
  getStudentTwin,
  getStudentAcademicProfile,
  getStudentCourses,
  getStudentPerformance,
  getStudentAttendance,
  getStudentHistory,
};
