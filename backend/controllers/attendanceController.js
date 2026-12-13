const mongoose = require("mongoose");
const AttendanceRecord = require("../models/attendanceRecord");
const AttendanceSession = require("../models/attendanceSession");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Semester = require("../models/semester");
const Student = require("../models/student");

const statuses = ["PRESENT", "ABSENT", "LATE", "EXCUSED"];
const sessionFields = ["courseId", "semesterId", "sessionDate", "title", "notes"];

const withTransaction = async (callback) => {
    const transaction = await mongoose.startSession();
    try {
        return await transaction.withTransaction(() => callback(transaction));
    } finally {
        await transaction.endSession();
    }
};

const sendError = (res, error, operation) => {
    if (error && error.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "An attendance session or record with these values already exists."
        });
    }
    if (error && (error.name === "ValidationError" || error.name === "CastError")) {
        return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({
        success: false,
        message: `Unable to ${operation} attendance data.`
    });
};

const validateId = (id, label, res) => {
    if (mongoose.isObjectIdOrHexString(id)) return true;
    res.status(400).json({ success: false, message: `Invalid ${label} ID.` });
    return false;
};

const sendMissing = (res, error) => {
    if (error.code !== "ATTENDANCE_NOT_FOUND" && error.code !== "COURSE_NOT_FOUND"
        && error.code !== "SEMESTER_NOT_FOUND" && error.code !== "STUDENT_NOT_FOUND") {
        return false;
    }
    res.status(404).json({ success: false, message: error.message });
    return true;
};

const readSessionData = (body, res, partial) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        res.status(400).json({
            success: false,
            message: "Attendance session data must be provided as a JSON object."
        });
        return null;
    }
    const unsupported = Object.keys(body).filter((field) => !sessionFields.includes(field));
    if (unsupported.length) {
        res.status(400).json({
            success: false,
            message: `Unsupported attendance session field(s): ${unsupported.join(", ")}.`
        });
        return null;
    }
    for (const field of ["courseId", "semesterId"]) {
        if (body[field] !== undefined && !validateId(body[field], field.replace("Id", ""), res)) {
            return null;
        }
    }
    if (!partial) {
        for (const field of ["courseId", "semesterId", "sessionDate", "title"]) {
            if (body[field] === undefined || body[field] === "") {
                res.status(400).json({
                    success: false,
                    message: `${field} is required.`
                });
                return null;
            }
        }
    }
    if (body.sessionDate !== undefined
        && (typeof body.sessionDate !== "string" || Number.isNaN(Date.parse(body.sessionDate)))) {
        res.status(400).json({ success: false, message: "sessionDate must be a valid date." });
        return null;
    }
    return body;
};

const createAttendanceSession = async (req, res) => {
    const data = readSessionData(req.body, res, false);
    if (!data) return;
    try {
        const attendanceSession = await withTransaction(async (transaction) => {
            const [course, semester] = await Promise.all([
                Course.findById(data.courseId).session(transaction),
                Semester.findById(data.semesterId).session(transaction)
            ]);
            if (!course) {
                const error = new Error("Course not found.");
                error.code = "COURSE_NOT_FOUND";
                throw error;
            }
            if (!semester) {
                const error = new Error("Semester not found.");
                error.code = "SEMESTER_NOT_FOUND";
                throw error;
            }
            const sessionDate = new Date(data.sessionDate);
            if (sessionDate < semester.startDate || sessionDate > semester.endDate) {
                const error = new Error("Session date must fall within the semester dates.");
                error.name = "ValidationError";
                throw error;
            }
            const created = new AttendanceSession({
                course: data.courseId,
                semester: data.semesterId,
                sessionDate,
                title: data.title,
                notes: data.notes
            });
            await created.save({ session: transaction });
            return created;
        });
        return res.status(201).json({
            success: true,
            message: "Attendance session created successfully.",
            data: attendanceSession
        });
    } catch (error) {
        if (sendMissing(res, error)) return;
        return sendError(res, error, "create");
    }
};

const getAttendanceSessions = async (req, res) => {
    try {
        const filter = {};
        for (const [param, field, label] of [
            ["courseId", "course", "course"],
            ["semesterId", "semester", "semester"]
        ]) {
            if (req.query[param]) {
                if (!validateId(req.query[param], label, res)) return;
                filter[field] = req.query[param];
            }
        }
        if (req.query.date) {
            const date = new Date(req.query.date);
            if (Number.isNaN(date.getTime())) {
                return res.status(400).json({ success: false, message: "date must be valid." });
            }
            filter.sessionDate = {
                $gte: new Date(date.setHours(0, 0, 0, 0)),
                $lt: new Date(date.setHours(23, 59, 59, 999))
            };
        }
        const sessions = await AttendanceSession.find(filter)
            .populate("course semester")
            .sort({ sessionDate: -1 });
        return res.status(200).json({ success: true, count: sessions.length, data: sessions });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const getAttendanceSession = async (req, res) => {
    if (!validateId(req.params.id, "attendance session", res)) return;
    try {
        const attendanceSession = await AttendanceSession.findById(req.params.id)
            .populate("course semester");
        if (!attendanceSession) {
            return res.status(404).json({ success: false, message: "Attendance session not found." });
        }
        return res.status(200).json({ success: true, data: attendanceSession });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const updateAttendanceSession = async (req, res) => {
    if (!validateId(req.params.id, "attendance session", res)) return;
    const data = readSessionData(req.body, res, true);
    if (!data) return;
    try {
        const attendanceSession = await AttendanceSession.findById(req.params.id);
        if (!attendanceSession) {
            return res.status(404).json({ success: false, message: "Attendance session not found." });
        }
        const nextCourse = data.courseId || attendanceSession.course;
        const nextSemester = data.semesterId || attendanceSession.semester;
        const sessionDate = data.sessionDate ? new Date(data.sessionDate) : attendanceSession.sessionDate;
        const hasRecords = await AttendanceRecord.exists({ session: attendanceSession._id });
        if (hasRecords && (
            String(nextCourse) !== String(attendanceSession.course)
            || String(nextSemester) !== String(attendanceSession.semester)
            || sessionDate.getTime() !== attendanceSession.sessionDate.getTime()
        )) {
            return res.status(422).json({
                success: false,
                message: "A session with attendance records cannot change its course, semester, or date."
            });
        }
        const semester = await Semester.findById(nextSemester);
        if (!semester) {
            return res.status(404).json({ success: false, message: "Semester not found." });
        }
        if (sessionDate < semester.startDate || sessionDate > semester.endDate) {
            return res.status(400).json({
                success: false,
                message: "Session date must fall within the semester dates."
            });
        }
        attendanceSession.course = nextCourse;
        attendanceSession.semester = nextSemester;
        if (data.sessionDate !== undefined) attendanceSession.sessionDate = sessionDate;
        if (data.title !== undefined) attendanceSession.title = data.title;
        if (data.notes !== undefined) attendanceSession.notes = data.notes;
        await attendanceSession.save();
        return res.status(200).json({
            success: true,
            message: "Attendance session updated successfully.",
            data: attendanceSession
        });
    } catch (error) {
        return sendError(res, error, "update");
    }
};

const deleteAttendanceSession = async (req, res) => {
    if (!validateId(req.params.id, "attendance session", res)) return;
    try {
        const deleted = await withTransaction(async (transaction) => {
            const attendanceSession = await AttendanceSession.findById(req.params.id).session(transaction);
            if (!attendanceSession) return null;
            await AttendanceRecord.deleteMany({ session: attendanceSession._id }, { session: transaction });
            await attendanceSession.deleteOne({ session: transaction });
            return attendanceSession;
        });
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Attendance session not found." });
        }
        return res.status(200).json({
            success: true,
            message: "Attendance session deleted successfully.",
            data: deleted
        });
    } catch (error) {
        return sendError(res, error, "delete");
    }
};

const readAttendanceEntries = (body, res) => {
    const entries = Array.isArray(body) ? body : [body];
    if (!entries.length || entries.some((entry) => (
        !entry || typeof entry !== "object" || Array.isArray(entry)
        || Object.keys(entry).some((field) => !["studentId", "status", "note"].includes(field))
        || !validateId(entry.studentId, "student", res)
        || !statuses.includes(entry.status)
        || (entry.note !== undefined && typeof entry.note !== "string")
    ))) {
        if (!res.headersSent) {
            res.status(400).json({
                success: false,
                message: "Each attendance record requires a valid studentId and status."
            });
        }
        return null;
    }
    const ids = entries.map((entry) => entry.studentId);
    if (new Set(ids.map(String)).size !== ids.length) {
        res.status(400).json({
            success: false,
            message: "A student can only be marked once per attendance session."
        });
        return null;
    }
    return entries;
};

const markAttendance = async (req, res) => {
    if (!validateId(req.params.id, "attendance session", res)) return;
    const entries = readAttendanceEntries(req.body, res);
    if (!entries) return;
    try {
        const result = await withTransaction(async (transaction) => {
            const attendanceSession = await AttendanceSession.findById(req.params.id).session(transaction);
            if (!attendanceSession) {
                const error = new Error("Attendance session not found.");
                error.code = "ATTENDANCE_NOT_FOUND";
                throw error;
            }
            const studentIds = entries.map((entry) => entry.studentId);
            const enrollments = await Enrollment.find({
                student: { $in: studentIds },
                course: attendanceSession.course,
                semester: attendanceSession.semester,
                status: "Active"
            }).session(transaction);
            const enrollmentByStudent = new Map(
                enrollments.map((enrollment) => [String(enrollment.student), enrollment])
            );
            const missingStudents = studentIds.filter((id) => !enrollmentByStudent.has(String(id)));
            if (missingStudents.length) {
                const error = new Error(
                    `Students must have an active enrollment in this course and semester: ${missingStudents.join(", ")}.`
                );
                error.code = "ENROLLMENT_REQUIRED";
                throw error;
            }
            const operations = entries.map((entry) => ({
                updateOne: {
                    filter: { session: attendanceSession._id, student: entry.studentId },
                    update: {
                        $set: {
                            enrollment: enrollmentByStudent.get(String(entry.studentId))._id,
                            status: entry.status,
                            note: entry.note || ""
                        }
                    },
                    upsert: true
                }
            }));
            return AttendanceRecord.bulkWrite(operations, { session: transaction, ordered: true });
        });
        return res.status(200).json({
            success: true,
            data: {
                saved: result.upsertedCount,
                updated: result.matchedCount
            }
        });
    } catch (error) {
        if (sendMissing(res, error)) return;
        if (error.code === "ENROLLMENT_REQUIRED") {
            return res.status(422).json({ success: false, message: error.message });
        }
        return sendError(res, error, "save");
    }
};

const updateAttendanceRecord = async (req, res) => {
    if (!validateId(req.params.id, "attendance record", res)) return;
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)
        || Object.keys(req.body).some((field) => !["status", "note"].includes(field))
        || (req.body.status !== undefined && !statuses.includes(req.body.status))
        || (req.body.note !== undefined && typeof req.body.note !== "string")) {
        return res.status(400).json({
            success: false,
            message: "Provide a valid attendance status and/or note."
        });
    }
    try {
        const record = await AttendanceRecord.findById(req.params.id);
        if (!record) {
            return res.status(404).json({ success: false, message: "Attendance record not found." });
        }
        if (req.body.status !== undefined) record.status = req.body.status;
        if (req.body.note !== undefined) record.note = req.body.note;
        await record.save();
        return res.status(200).json({
            success: true,
            message: "Attendance record updated successfully.",
            data: record
        });
    } catch (error) {
        return sendError(res, error, "update");
    }
};

const getAttendanceRecords = async (req, res) => {
    try {
        const filter = {};
        for (const [param, field, label] of [
            ["studentId", "student", "student"],
            ["sessionId", "session", "attendance session"]
        ]) {
            if (req.query[param]) {
                if (!validateId(req.query[param], label, res)) return;
                filter[field] = req.query[param];
            }
        }
        if (req.query.courseId) {
            if (!validateId(req.query.courseId, "course", res)) return;
            const sessions = await AttendanceSession.find({ course: req.query.courseId }).select("_id");
            filter.session = { $in: sessions.map((item) => item._id) };
        }
        const records = await AttendanceRecord.find(filter)
            .populate("student enrollment session")
            .sort({ createdAt: -1 });
        return res.status(200).json({ success: true, count: records.length, data: records });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const getStudentAttendanceHistory = async (req, res) => {
    if (!validateId(req.params.studentId, "student", res)) return;
    try {
        const student = await Student.findById(req.params.studentId);
        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found." });
        }
        const records = await AttendanceRecord.find({ student: req.params.studentId })
            .populate("session enrollment")
            .sort({ createdAt: -1 });
        return res.status(200).json({ success: true, count: records.length, data: records });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const getCourseAttendanceHistory = async (req, res) => {
    if (!validateId(req.params.courseId, "course", res)) return;
    try {
        const course = await Course.findById(req.params.courseId);
        if (!course) {
            return res.status(404).json({ success: false, message: "Course not found." });
        }
        const sessions = await AttendanceSession.find({ course: req.params.courseId });
        const records = await AttendanceRecord.find({
            session: { $in: sessions.map((item) => item._id) }
        }).populate("student enrollment session").sort({ createdAt: -1 });
        return res.status(200).json({ success: true, count: records.length, data: records });
    } catch (error) {
        return sendError(res, error, "load");
    }
};

const getStudentAttendanceSummary = async (req, res) => {
    if (!validateId(req.params.studentId, "student", res)) return;
    try {
        const student = await Student.findById(req.params.studentId);
        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found." });
        }
        const records = await AttendanceRecord.find({ student: req.params.studentId });
        const sessionIds = [...new Set(records.map((record) => String(record.session)))];
        const sessions = await AttendanceSession.find({
            _id: { $in: sessionIds }
        }).populate("course semester");
        const sessionById = new Map(sessions.map((item) => [String(item._id), item]));
        const grouped = new Map();
        for (const record of records) {
            const session = sessionById.get(String(record.session));
            if (!session) continue;
            const courseId = session.course._id || session.course;
            const semesterId = session.semester._id || session.semester;
            const key = `${courseId}:${semesterId}`;
            if (!grouped.has(key)) {
                grouped.set(key, {
                    course: session.course,
                    semester: session.semester,
                    present: 0,
                    absent: 0,
                    late: 0,
                    excused: 0
                });
            }
            const summary = grouped.get(key);
            summary[record.status.toLowerCase()] += 1;
        }
        const data = [...grouped.values()].map((item) => {
            const denominator = item.present + item.absent + item.late;
            return {
                course: item.course,
                semester: item.semester,
                present: item.present,
                absent: item.absent,
                late: item.late,
                excused: item.excused,
                attendanceRate: denominator
                    ? Math.round(((item.present + item.late) / denominator) * 10000) / 100
                    : null
            };
        });
        return res.status(200).json({ success: true, count: data.length, data });
    } catch (error) {
        return sendError(res, error, "calculate");
    }
};

const getAttendanceReport = async (req, res) => {
    try {
        const filter = {};
        if (req.query.courseId) {
            if (!validateId(req.query.courseId, "course", res)) return;
            const sessions = await AttendanceSession.find({ course: req.query.courseId }).select("_id");
            filter.session = { $in: sessions.map((item) => item._id) };
        }
        if (req.query.semesterId) {
            if (!validateId(req.query.semesterId, "semester", res)) return;
            const sessions = await AttendanceSession.find({ semester: req.query.semesterId }).select("_id");
            filter.session = {
                $in: sessions.map((item) => item._id).filter((id) => (
                    !filter.session || filter.session.$in.some((courseSession) => String(courseSession) === String(id))
                ))
            };
        }
        const records = await AttendanceRecord.find(filter).populate("student enrollment session");
        const grouped = new Map();
        for (const record of records) {
            const studentId = record.student && record.student._id
                ? record.student._id
                : record.student;
            const id = String(studentId);
            if (!grouped.has(id)) {
                grouped.set(id, {
                    student: record.student,
                    present: 0,
                    absent: 0,
                    late: 0,
                    excused: 0
                });
            }
            grouped.get(id)[record.status.toLowerCase()] += 1;
        }
        const data = [...grouped.values()].map((item) => {
            const total = item.present + item.absent + item.late;
            return {
                ...item,
                attendanceRate: total
                    ? Math.round(((item.present + item.late) / total) * 10000) / 100
                    : null
            };
        });
        return res.status(200).json({ success: true, count: data.length, data });
    } catch (error) {
        return sendError(res, error, "generate");
    }
};

module.exports = {
    createAttendanceSession,
    getAttendanceSessions,
    getAttendanceSession,
    updateAttendanceSession,
    deleteAttendanceSession,
    markAttendance,
    updateAttendanceRecord,
    getAttendanceRecords,
    getStudentAttendanceHistory,
    getCourseAttendanceHistory,
    getStudentAttendanceSummary,
    getAttendanceReport
};
