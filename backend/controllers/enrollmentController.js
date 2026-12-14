const mongoose = require("mongoose");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Semester = require("../models/semester");
const Student = require("../models/student");

const enrollmentFields = ["studentId", "courseId", "semesterId", "enrolledAt"];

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
            message: "This student is already enrolled in this course for the semester."
        });
    }
    if (error && (error.name === "ValidationError" || error.name === "CastError")) {
        return res.status(400).json({ success: false, message: error.message });
    }
    if (process.env.NODE_ENV !== "production") {
        console.error(`[enrollments] Unable to ${operation} enrollment:`, error);
    }
    return res.status(500).json({
        success: false,
        message: `Unable to ${operation} enrollment.`
    });
};

const validateId = (id, label, res) => {
    if (mongoose.isObjectIdOrHexString(id)) return true;
    res.status(400).json({ success: false, message: `Invalid ${label} ID.` });
    return false;
};

const readEnrollmentData = (body, res) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        res.status(400).json({
            success: false,
            message: "Enrollment data must be provided as a JSON object."
        });
        return null;
    }
    const unsupported = Object.keys(body).filter((field) => !enrollmentFields.includes(field));
    if (unsupported.length) {
        res.status(400).json({
            success: false,
            message: `Unsupported enrollment field(s): ${unsupported.join(", ")}.`
        });
        return null;
    }
    for (const field of ["studentId", "courseId", "semesterId"]) {
        if (!validateId(body[field], field.replace("Id", ""), res)) return null;
    }
    if (body.enrolledAt !== undefined
        && (typeof body.enrolledAt !== "string"
            || !body.enrolledAt.trim()
            || Number.isNaN(Date.parse(body.enrolledAt)))) {
        res.status(400).json({
            success: false,
            message: "enrolledAt must be a valid date."
        });
        return null;
    }
    return body;
};

const increaseCourseCount = async (courseId, session) => {
    const course = await Course.findOneAndUpdate(
        {
            _id: courseId,
            status: "Active",
            $expr: { $lt: ["$enrolledStudents", "$capacity"] }
        },
        { $inc: { enrolledStudents: 1 } },
        { new: true, session }
    );
    if (course) return;

    const currentCourse = await Course.findById(courseId).session(session);
    if (!currentCourse) {
        const error = new Error("Course not found.");
        error.code = "COURSE_NOT_FOUND";
        throw error;
    }
    if (currentCourse.status !== "Active") {
        const error = new Error("Course is inactive.");
        error.code = "COURSE_INACTIVE";
        throw error;
    }
    const error = new Error(
        currentCourse.enrolledStudents >= currentCourse.capacity
            ? "Course has reached capacity."
            : "Course availability changed; retry the enrollment."
    );
    error.code = "COURSE_CAPACITY_REACHED";
    throw error;
};

const decreaseCourseCount = async (courseId, session) => {
    const course = await Course.findOneAndUpdate(
        { _id: courseId, enrolledStudents: { $gt: 0 } },
        { $inc: { enrolledStudents: -1 } },
        { new: true, session }
    );
    if (course) return;
    const exists = await Course.exists({ _id: courseId });
    if (!exists) {
        const error = new Error("Course not found.");
        error.code = "COURSE_NOT_FOUND";
        throw error;
    }
    throw new Error("Course enrollment count is inconsistent.");
};

const sendBusinessError = (res, error) => {
    if (!error || typeof error !== "object") return null;
    if (error.code === "COURSE_NOT_FOUND") {
        return res.status(404).json({ success: false, message: error.message });
    }
    if (error.code === "COURSE_INACTIVE" || error.code === "COURSE_CAPACITY_REACHED") {
        return res.status(409).json({ success: false, message: error.message });
    }
    if (error.code === "STUDENT_NOT_FOUND" || error.code === "SEMESTER_NOT_FOUND") {
        return res.status(404).json({ success: false, message: error.message });
    }
    if (error.code === "ENROLLMENT_WINDOW_CLOSED") {
        return res.status(400).json({ success: false, message: error.message });
    }
    return null;
};

const createEnrollment = async (req, res) => {
    const data = readEnrollmentData(req.body, res);
    if (!data) return;

    try {
        const enrollment = await withTransaction(async (session) => {
            const student = await Student.findById(data.studentId).session(session);
            if (!student) {
                const error = new Error("Student not found.");
                error.code = "STUDENT_NOT_FOUND";
                throw error;
            }

            const course = await Course.findById(data.courseId).session(session);
            if (!course) {
                const error = new Error("Course not found.");
                error.code = "COURSE_NOT_FOUND";
                throw error;
            }

            const semester = await Semester.findById(data.semesterId).session(session);
            if (!semester) {
                const error = new Error("Semester not found.");
                error.code = "SEMESTER_NOT_FOUND";
                throw error;
            }

            const enrolledAt = data.enrolledAt ? new Date(data.enrolledAt) : new Date();
            if (enrolledAt < semester.enrollmentStartDate
                || enrolledAt > semester.enrollmentEndDate) {
                const error = new Error("Enrollment date is outside the semester enrollment period.");
                error.code = "ENROLLMENT_WINDOW_CLOSED";
                throw error;
            }

            const match = {
                student: data.studentId,
                course: data.courseId,
                semester: data.semesterId
            };
            const existing = await Enrollment.findOne(match).session(session);
            if (existing && existing.status !== "Withdrawn") {
                const error = new Error("This student is already enrolled in this course for the semester.");
                error.code = 11000;
                throw error;
            }
            await increaseCourseCount(data.courseId, session);

            if (existing) {
                existing.status = "Active";
                existing.enrolledAt = enrolledAt;
                await existing.save({ session });
                return existing;
            }
            const created = new Enrollment({
                ...match,
                enrolledAt,
                status: "Active"
            });
            await created.save({ session });
            return created;
        });
        return res.status(201).json({
            success: true,
            message: "Student enrolled successfully.",
            data: enrollment
        });
    } catch (error) {
        const businessResponse = sendBusinessError(res, error);
        if (businessResponse) return businessResponse;
        return sendError(res, error, "create");
    }
};

const getAllEnrollments = async (req, res) => {
    try {
        const enrollments = await Enrollment.find().populate("student course semester").sort({ enrolledAt: -1 });
        return res.status(200).json({
            success: true,
            count: enrollments.length,
            data: enrollments
        });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const getEnrollmentsByReference = async (req, res, field, param, label) => {
    const id = req.params[param];
    if (!validateId(id, label, res)) return;
    try {
        const enrollments = await Enrollment.find({ [field]: id })
            .populate("student course semester")
            .sort({ enrolledAt: -1 });
        return res.status(200).json({
            success: true,
            count: enrollments.length,
            data: enrollments
        });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const getEnrollmentsByStudent = (req, res) => (
    getEnrollmentsByReference(req, res, "student", "studentId", "student")
);
const getEnrollmentsByCourse = (req, res) => (
    getEnrollmentsByReference(req, res, "course", "courseId", "course")
);
const getEnrollmentsBySemester = (req, res) => (
    getEnrollmentsByReference(req, res, "semester", "semesterId", "semester")
);

const getEnrollmentById = async (req, res) => {
    if (!validateId(req.params.id, "enrollment", res)) return;
    try {
        const enrollment = await Enrollment.findById(req.params.id)
            .populate("student course semester");
        if (!enrollment) {
            return res.status(404).json({ success: false, message: "Enrollment not found." });
        }
        return res.status(200).json({ success: true, data: enrollment });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const updateEnrollment = async (req, res) => {
    if (!validateId(req.params.id, "enrollment", res)) return;
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)
        || Object.keys(req.body).some((field) => field !== "status")
        || !["Active", "Withdrawn", "Completed"].includes(req.body.status)) {
        return res.status(400).json({
            success: false,
            message: "Only a valid enrollment status can be updated."
        });
    }

    try {
        const enrollment = await withTransaction(async (session) => {
            const current = await Enrollment.findById(req.params.id).session(session);
            if (!current) return null;
            if (current.status !== req.body.status) {
                if (current.status === "Active") {
                    await decreaseCourseCount(current.course, session);
                } else if (req.body.status === "Active") {
                    await increaseCourseCount(current.course, session);
                }
                current.status = req.body.status;
                await current.save({ session });
            }
            return current;
        });
        if (!enrollment) {
            return res.status(404).json({ success: false, message: "Enrollment not found." });
        }
        return res.status(200).json({
            success: true,
            message: "Enrollment updated successfully.",
            data: enrollment
        });
    } catch (error) {
        const businessResponse = sendBusinessError(res, error);
        if (businessResponse) return businessResponse;
        return sendError(res, error, "update");
    }
};

const withdrawEnrollment = async (req, res) => {
    if (!validateId(req.params.id, "enrollment", res)) return;
    try {
        const enrollment = await withTransaction(async (session) => {
            const current = await Enrollment.findById(req.params.id).session(session);
            if (!current) return null;
            if (current.status === "Active") {
                await decreaseCourseCount(current.course, session);
                current.status = "Withdrawn";
                await current.save({ session });
            }
            return current;
        });
        if (!enrollment) {
            return res.status(404).json({ success: false, message: "Enrollment not found." });
        }
        return res.status(200).json({
            success: true,
            message: "Enrollment withdrawn successfully.",
            data: enrollment
        });
    } catch (error) {
        const businessResponse = sendBusinessError(res, error);
        if (businessResponse) return businessResponse;
        return sendError(res, error, "withdraw");
    }
};

module.exports = {
    createEnrollment,
    getAllEnrollments,
    getEnrollmentById,
    updateEnrollment,
    withdrawEnrollment,
    getEnrollmentsByStudent,
    getEnrollmentsByCourse,
    getEnrollmentsBySemester
};
