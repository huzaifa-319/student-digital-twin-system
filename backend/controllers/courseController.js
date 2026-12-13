const mongoose = require("mongoose");
const Course = require("../models/course");

const courseFields = [
    "courseCode",
    "courseName",
    "department",
    "creditHours",
    "instructor",
    "semester",
    "academicYear",
    "enrolledStudents",
    "capacity",
    "status"
];

const getDuplicateMessage = (error) => {
    if (!error || error.code !== 11000) {
        return null;
    }

    const fields = new Set([
        ...Object.keys(error.keyPattern || {}),
        ...Object.keys(error.keyValue || {})
    ]);

    if (fields.has("courseCode")) {
        return "A course with this course code already exists.";
    }
    return "A course with one or more unique values already exists.";
};

const sendCourseError = (res, error, operation) => {
    const duplicateMessage = getDuplicateMessage(error);
    if (duplicateMessage) {
        return res.status(409).json({
            success: false,
            message: duplicateMessage
        });
    }

    if (error && (error.name === "ValidationError" || error.name === "CastError")) {
        return res.status(400).json({
            success: false,
            message: error.message || "Invalid course data."
        });
    }

    return res.status(500).json({
        success: false,
        message: `Unable to ${operation} course.`
    });
};

const validateCourseId = (id, res) => {
    if (mongoose.isObjectIdOrHexString(id)) {
        return true;
    }

    res.status(400).json({
        success: false,
        message: "Invalid course ID."
    });
    return false;
};

const getCourseData = (body, res) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        res.status(400).json({
            success: false,
            message: "Course data must be provided as a JSON object."
        });
        return null;
    }

    const unsupportedFields = Object.keys(body).filter(
        (field) => !courseFields.includes(field)
    );
    if (unsupportedFields.length > 0) {
        res.status(400).json({
            success: false,
            message: `Unsupported course field(s): ${unsupportedFields.join(", ")}.`
        });
        return null;
    }

    return body;
};

const hasDuplicateCourseCode = async (courseCode, excludedId) => {
    if (typeof courseCode !== "string" || !courseCode.trim()) {
        return false;
    }

    const query = { courseCode: courseCode.trim() };
    if (excludedId) {
        query._id = { $ne: excludedId };
    }

    return Boolean(await Course.exists(query));
};

const createCourse = async (req, res) => {
    const courseData = getCourseData(req.body, res);
    if (!courseData) {
        return;
    }

    try {
        if (await hasDuplicateCourseCode(courseData.courseCode)) {
            return res.status(409).json({
                success: false,
                message: "A course with this course code already exists."
            });
        }

        const course = await Course.create(courseData);
        return res.status(201).json({
            success: true,
            message: "Course created successfully.",
            data: course
        });
    } catch (error) {
        return sendCourseError(res, error, "create");
    }
};

const getAllCourses = async (req, res) => {
    try {
        const courses = await Course.find();
        return res.status(200).json({
            success: true,
            count: courses.length,
            data: courses
        });
    } catch (error) {
        return sendCourseError(res, error, "load");
    }
};

const getCourseById = async (req, res) => {
    if (!validateCourseId(req.params.id, res)) {
        return;
    }

    try {
        const course = await Course.findById(req.params.id);
        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: course
        });
    } catch (error) {
        return sendCourseError(res, error, "load");
    }
};

const updateCourse = async (req, res) => {
    if (!validateCourseId(req.params.id, res)) {
        return;
    }

    const courseData = getCourseData(req.body, res);
    if (!courseData) {
        return;
    }

    try {
        const course = await Course.findById(req.params.id);
        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found."
            });
        }

        if (await hasDuplicateCourseCode(courseData.courseCode, course._id)) {
            return res.status(409).json({
                success: false,
                message: "A course with this course code already exists."
            });
        }

        Object.assign(course, courseData);
        await course.save();

        return res.status(200).json({
            success: true,
            message: "Course updated successfully.",
            data: course
        });
    } catch (error) {
        return sendCourseError(res, error, "update");
    }
};

const deleteCourse = async (req, res) => {
    if (!validateCourseId(req.params.id, res)) {
        return;
    }

    try {
        const course = await Course.findByIdAndDelete(req.params.id);
        if (!course) {
            return res.status(404).json({
                success: false,
                message: "Course not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Course deleted successfully.",
            data: course
        });
    } catch (error) {
        return sendCourseError(res, error, "delete");
    }
};

module.exports = {
    createCourse,
    getAllCourses,
    getCourseById,
    updateCourse,
    deleteCourse
};
