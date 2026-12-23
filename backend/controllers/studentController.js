
const Student = require("../models/student");
const mongoose = require("mongoose");
const Enrollment = require("../models/enrollment");
const Course = require("../models/course");
const AttendanceRecord = require("../models/attendanceRecord");
const ExaminationResult = require("../models/examinationResult");
const Recommendation = require("../models/recommendation");

const validateStudentId = (id, res) => {
    if (mongoose.isObjectIdOrHexString(id)) return true;
    res.status(400).json({
        success: false,
        message: "Invalid student ID."
    });
    return false;
};

const sendStudentWriteError = (res, error) => {
    if (error && (error.name === "ValidationError" || error.name === "CastError")) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
    return res.status(500).json({
        success: false,
        message: error.message
    });
};

const getDuplicateKeyMessage = (error) => {
    if (!error || error.code !== 11000) {
        return null;
    }

    const fields = new Set([
        ...Object.keys(error.keyPattern || {}),
        ...Object.keys(error.keyValue || {})
    ]);

    if (fields.has("email")) {
        return "A student with this email address already exists.";
    }
    if (fields.has("studentId")) {
        return "A student with this Student ID already exists.";
    }
    return "A student record with this value already exists.";
};

// Register a new student
const registerStudent = async (req, res) => {
    try {

        // Get student data from request body
        const { name, email, studentId, department, semester } = req.body;

        // Create a new student
        const student = await Student.create({
            name,
            email,
            studentId,
            department,
            semester
        });

        // Send success response
        res.status(201).json({
            success: true,
            message: "Student registered successfully!",
            data: student
        });

    } catch (error) {

        const duplicateMessage = getDuplicateKeyMessage(error);
        if (duplicateMessage) {
            return res.status(409).json({
                success: false,
                message: duplicateMessage
            });
        }

        return sendStudentWriteError(res, error);
    }
};


// Get all registered students
const getAllStudents = async (req, res) => {
    try {
        const students = await Student.find();

        res.status(200).json({
            success: true,
            count: students.length,
            data: students
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getStudentById = async (req, res) => {
    if (!validateStudentId(req.params.id, res)) {
        return;
    }
    try {
        const student = await Student.findById(req.params.id);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            data: student
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// Update student
const updateStudent = async (req, res) => {
    if (!validateStudentId(req.params.id, res)) {
        return;
    }
    try {
        const student = await Student.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Student updated successfully!",
            data: student
        });

    } catch (error) {
        const duplicateMessage = getDuplicateKeyMessage(error);
        if (duplicateMessage) {
            return res.status(409).json({
                success: false,
                message: duplicateMessage
            });
        }

        return sendStudentWriteError(res, error);
    }
};


 // Delete student
const deleteStudent = async (req, res) => {
    if (!validateStudentId(req.params.id, res)) return;
    const session = await mongoose.startSession();
    try {
        let student;
        await session.withTransaction(async () => {
            student = await Student.findById(req.params.id).session(session);
            if (!student) return;
            const activeEnrollments = await Enrollment.find({
                student: student._id,
                status: "Active",
            }).select("course").session(session);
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
            await Promise.all([
                Enrollment.deleteMany({ student: student._id }).session(session),
                AttendanceRecord.deleteMany({ student: student._id }).session(session),
                ExaminationResult.deleteMany({ student: student._id }).session(session),
                Recommendation.deleteMany({ student: student._id }).session(session),
            ]);
            await Student.deleteOne({ _id: student._id }).session(session);
        });
        if (!student) return res.status(404).json({ success: false, message: "Student not found" });
        return res.status(200).json({
            success: true,
            message: "Student and all related academic records deleted successfully.",
            data: student
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    } finally {
        await session.endSession();
    }
};



// Export controller
module.exports = { registerStudent, getAllStudents, getStudentById, updateStudent,deleteStudent   }; 
