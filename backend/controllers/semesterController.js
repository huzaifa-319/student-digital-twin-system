const mongoose = require("mongoose");
const Semester = require("../models/semester");
const Enrollment = require("../models/enrollment");
const Course = require("../models/course");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const AttendanceSession = require("../models/attendanceSession");
const AttendanceRecord = require("../models/attendanceRecord");
const Settings = require("../models/settings");

const semesterFields = [
    "name",
    "academicYear",
    "startDate",
    "endDate",
    "enrollmentStartDate",
    "enrollmentEndDate",
    "status"
];

const withTransaction = async (callback) => {
    const session = await mongoose.startSession();
    try {
        return await session.withTransaction(() => callback(session));
    } finally {
        await session.endSession();
    }
};

const sendError = (res, error, operation) => {
    if (error && error.code === 11000) {
        return res.status(409).json({
            success: false,
            message: error.keyPattern && error.keyPattern.status
                ? "Only one semester can be current at a time."
                : "A semester with this name and academic year already exists."
        });
    }
    if (error && (error.name === "ValidationError" || error.name === "CastError")) {
        return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({
        success: false,
        message: `Unable to ${operation} semester.`
    });
};

const validateId = (id, res) => {
    if (mongoose.isObjectIdOrHexString(id)) return true;
    res.status(400).json({ success: false, message: "Invalid semester ID." });
    return false;
};

const getSemesterData = (body, res) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        res.status(400).json({
            success: false,
            message: "Semester data must be provided as a JSON object."
        });
        return null;
    }
    const unsupported = Object.keys(body).filter((field) => !semesterFields.includes(field));
    if (unsupported.length) {
        res.status(400).json({
            success: false,
            message: `Unsupported semester field(s): ${unsupported.join(", ")}.`
        });
        return null;
    }
    return body;
};

const changeCurrentSemester = async (semester, session) => {
    if (semester.status === "Current") {
        await Semester.updateMany(
            { status: "Current", _id: { $ne: semester._id } },
            { $set: { status: "Completed" } },
            { session }
        );
    }
};

const createSemester = async (req, res) => {
    const data = getSemesterData(req.body, res);
    if (!data) return;

    try {
        const semester = await withTransaction(async (session) => {
            const created = new Semester(data);
            await changeCurrentSemester(created, session);
            await created.save({ session });
            return created;
        });
        return res.status(201).json({
            success: true,
            message: "Semester created successfully.",
            data: semester
        });
    } catch (error) {
        return sendError(res, error, "create");
    }
};

const getAllSemesters = async (req, res) => {
    try {
        const semesters = await Semester.find().sort({ startDate: -1 });
        return res.status(200).json({
            success: true,
            count: semesters.length,
            data: semesters
        });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const getCurrentSemester = async (req, res) => {
    try {
        const semester = await Semester.findOne({ status: "Current" });
        if (!semester) {
            return res.status(404).json({
                success: false,
                message: "No current semester is configured."
            });
        }
        return res.status(200).json({ success: true, data: semester });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const getSemesterById = async (req, res) => {
    if (!validateId(req.params.id, res)) return;
    try {
        const semester = await Semester.findById(req.params.id);
        if (!semester) {
            return res.status(404).json({ success: false, message: "Semester not found." });
        }
        return res.status(200).json({ success: true, data: semester });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const updateSemester = async (req, res) => {
    if (!validateId(req.params.id, res)) return;
    const data = getSemesterData(req.body, res);
    if (!data) return;

    try {
        const semester = await withTransaction(async (session) => {
            const existing = await Semester.findById(req.params.id).session(session);
            if (!existing) return null;
            Object.assign(existing, data);
            await changeCurrentSemester(existing, session);
            await existing.save({ session });
            return existing;
        });
        if (!semester) {
            return res.status(404).json({ success: false, message: "Semester not found." });
        }
        return res.status(200).json({
            success: true,
            message: "Semester updated successfully.",
            data: semester
        });
    } catch (error) {
        return sendError(res, error, "update");
    }
};

const deleteSemester = async (req, res) => {
    if (!validateId(req.params.id, res)) return;
    const session = await mongoose.startSession();
    try {
        let semester;
        await session.withTransaction(async () => {
            semester = await Semester.findById(req.params.id).session(session);
            if (!semester) return;
            const [examinations, attendanceSessions, activeEnrollments] = await Promise.all([
                Examination.find({ semester: semester._id }).select("_id").session(session),
                AttendanceSession.find({ semester: semester._id }).select("_id").session(session),
                Enrollment.find({ semester: semester._id, status: "Active" }).select("course").session(session),
            ]);
            const activeCounts = new Map();
            for (const enrollment of activeEnrollments) {
                const key = String(enrollment.course);
                activeCounts.set(key, (activeCounts.get(key) || 0) + 1);
            }
            for (const [courseId, count] of activeCounts) {
                const course = await Course.findById(courseId).session(session);
                if (course) {
                    course.enrolledStudents = Math.max(0, Number(course.enrolledStudents || 0) - count);
                    await course.save({ session });
                }
            }
            const examIds = examinations.map((item) => item._id);
            const attendanceSessionIds = attendanceSessions.map((item) => item._id);
            await Promise.all([
                Enrollment.deleteMany({ semester: semester._id }).session(session),
                ExaminationResult.deleteMany({ examination: { $in: examIds } }).session(session),
                Examination.deleteMany({ semester: semester._id }).session(session),
                AttendanceRecord.deleteMany({ session: { $in: attendanceSessionIds } }).session(session),
                AttendanceSession.deleteMany({ semester: semester._id }).session(session),
                Settings.updateMany(
                    { defaultSemester: semester._id },
                    { $set: { defaultSemester: null } },
                    { session },
                ),
            ]);
            await Semester.deleteOne({ _id: semester._id }).session(session);
        });
        if (!semester) return res.status(404).json({ success: false, message: "Semester not found." });
        return res.status(200).json({
            success: true,
            message: "Semester and all related enrollments, assessments, results, and attendance records deleted successfully.",
            data: semester
        });
    } catch (error) {
        return sendError(res, error, "delete");
    } finally {
        await session.endSession();
    }
};

module.exports = {
    createSemester,
    getAllSemesters,
    getCurrentSemester,
    getSemesterById,
    updateSemester,
    deleteSemester
};
