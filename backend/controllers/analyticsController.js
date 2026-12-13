const mongoose = require("mongoose");
const AttendanceRecord = require("../models/attendanceRecord");
const AttendanceSession = require("../models/attendanceSession");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Semester = require("../models/semester");
const Student = require("../models/student");

const parsePagination = (query, res) => {
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        res.status(400).json({
            success: false,
            message: "page must be a positive integer and limit must be between 1 and 100."
        });
        return null;
    }
    return { page, limit };
};

const validateFilters = (query, res) => {
    for (const [field, label] of [
        ["courseId", "course"],
        ["semesterId", "semester"],
        ["studentId", "student"]
    ]) {
        if (query[field] && !mongoose.isObjectIdOrHexString(query[field])) {
            res.status(400).json({ success: false, message: `Invalid ${label} ID.` });
            return false;
        }
    }
    if (query.department !== undefined
        && (typeof query.department !== "string" || !query.department.trim())) {
        res.status(400).json({ success: false, message: "department must be a non-empty string." });
        return false;
    }
    for (const field of ["from", "to"]) {
        if (query[field] && Number.isNaN(Date.parse(query[field]))) {
            res.status(400).json({ success: false, message: `${field} must be a valid date.` });
            return false;
        }
    }
    return true;
};

const paginate = (items, { page, limit }) => ({
    data: items.slice((page - 1) * limit, page * limit),
    meta: {
        page,
        limit,
        total: items.length,
        totalPages: Math.ceil(items.length / limit)
    }
});

const getDepartmentDistribution = async (department) => {
    const pipeline = [];
    if (department) pipeline.push({ $match: { department } });
    pipeline.push(
        { $group: { _id: "$department", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } }
    );
    return Student.aggregate(pipeline);
};

const getEnrollmentDistributions = async ({ courseId, semesterId, department }) => {
    const courseMatches = [];
    if (courseId) courseMatches.push({ $match: { _id: new mongoose.Types.ObjectId(courseId) } });
    if (department) courseMatches.push({ $match: { "course.department": department } });
    const coursePipeline = [
        { $match: { status: "Active", ...(semesterId ? { semester: new mongoose.Types.ObjectId(semesterId) } : {}) } },
        { $group: { _id: "$course", count: { $sum: 1 } } },
        { $lookup: { from: "courses", localField: "_id", foreignField: "_id", as: "course" } },
        { $unwind: "$course" },
        ...courseMatches,
        {
            $project: {
                _id: 0,
                courseId: "$course._id",
                courseCode: "$course.courseCode",
                courseName: "$course.courseName",
                department: "$course.department",
                count: 1
            }
        },
        { $sort: { count: -1, courseCode: 1 } }
    ];
    const semesterPipeline = [
        { $match: { status: "Active", ...(courseId ? { course: new mongoose.Types.ObjectId(courseId) } : {}) } },
        ...(department ? [
            { $lookup: { from: "courses", localField: "course", foreignField: "_id", as: "course" } },
            { $unwind: "$course" },
            { $match: { "course.department": department } }
        ] : []),
        { $group: { _id: "$semester", count: { $sum: 1 } } },
        { $lookup: { from: "semesters", localField: "_id", foreignField: "_id", as: "semester" } },
        { $unwind: "$semester" },
        ...(semesterId ? [{ $match: { "semester._id": new mongoose.Types.ObjectId(semesterId) } }] : []),
        { $sort: { "semester.startDate": -1 } },
        {
            $project: {
                _id: 0,
                semesterId: "$semester._id",
                name: "$semester.name",
                academicYear: "$semester.academicYear",
                count: 1
            }
        }
    ];
    const [courseDistribution, semesterDistribution] = await Promise.all([
        Enrollment.aggregate(coursePipeline),
        Enrollment.aggregate(semesterPipeline)
    ]);
    return { courseDistribution, semesterDistribution };
};

const resolveAttendanceSessions = async (query) => {
    const filter = {};
    if (query.courseId) filter.course = query.courseId;
    if (query.department) {
        const courses = await Course.find({ department: query.department }).select("_id");
        const departmentCourseIds = courses.map((course) => course._id);
        filter.course = query.courseId
            ? { $in: departmentCourseIds.filter((id) => String(id) === query.courseId) }
            : { $in: departmentCourseIds };
    }
    if (query.semesterId) filter.semester = query.semesterId;
    if (query.from || query.to) {
        filter.sessionDate = {};
        if (query.from) filter.sessionDate.$gte = new Date(query.from);
        if (query.to) filter.sessionDate.$lte = new Date(query.to);
    }
    return AttendanceSession.find(filter).select("_id sessionDate");
};

const countAttendance = (records) => {
    const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
    records.forEach((record) => {
        if (Object.prototype.hasOwnProperty.call(counts, record.status)) counts[record.status] += 1;
    });
    const total = counts.PRESENT + counts.ABSENT + counts.LATE;
    return {
        counts,
        totalRecords: records.length,
        averageAttendance: total
            ? Math.round(((counts.PRESENT + counts.LATE) / total) * 10000) / 100
            : null
    };
};

const getOverview = async (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination || !validateFilters(req.query, res)) return;
    try {
        const studentFilter = req.query.department ? { department: req.query.department } : {};
        const courseFilter = {
            status: "Active",
            ...(req.query.department ? { department: req.query.department } : {})
        };
        const departmentCourses = req.query.department
            ? await Course.find({ department: req.query.department }).select("_id")
            : null;
        const enrollmentFilter = {
            ...(req.query.courseId ? { course: req.query.courseId } : {}),
            ...(departmentCourses ? {
                course: req.query.courseId
                    ? {
                        $in: departmentCourses
                            .map((course) => course._id)
                            .filter((id) => String(id) === req.query.courseId)
                    }
                    : { $in: departmentCourses.map((course) => course._id) }
            } : {}),
            ...(req.query.semesterId ? { semester: req.query.semesterId } : {})
        };
        const activeEnrollmentFilter = { ...enrollmentFilter, status: "Active" };
        const [totalStudents, activeCourses, totalEnrollments, activeEnrollments, attendanceSessions, departments, distributions] =
            await Promise.all([
                Student.countDocuments(studentFilter),
                Course.countDocuments(courseFilter),
                Enrollment.countDocuments(enrollmentFilter),
                Enrollment.countDocuments(activeEnrollmentFilter),
                resolveAttendanceSessions(req.query),
                getDepartmentDistribution(),
                getEnrollmentDistributions(req.query)
            ]);
        const attendanceRecords = attendanceSessions.length
            ? await AttendanceRecord.find({
                session: { $in: attendanceSessions.map((item) => item._id) },
                ...(req.query.studentId ? { student: req.query.studentId } : {})
            }).select("status")
            : [];
        const attendance = countAttendance(attendanceRecords);
        return res.status(200).json({
            success: true,
            data: {
                totalStudents,
                activeCourses,
                totalEnrollments,
                activeEnrollments,
                averageAttendance: attendance.averageAttendance,
                averageGpa: null,
                gpaUnavailableReason: "No grading-point mapping is configured for this system.",
                departmentDistribution: paginate(departments, pagination),
                courseEnrollmentDistribution: paginate(distributions.courseDistribution, pagination),
                semesterEnrollmentDistribution: paginate(distributions.semesterDistribution, pagination)
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to calculate analytics overview."
        });
    }
};

const getEnrollmentAnalytics = async (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination || !validateFilters(req.query, res)) return;
    try {
        const distributions = await getEnrollmentDistributions(req.query);
        return res.status(200).json({
            success: true,
            data: {
                courseDistribution: paginate(distributions.courseDistribution, pagination),
                semesterDistribution: paginate(distributions.semesterDistribution, pagination)
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to calculate enrollment analytics."
        });
    }
};

const getAttendanceAnalytics = async (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination || !validateFilters(req.query, res)) return;
    try {
        const sessions = await resolveAttendanceSessions(req.query);
        const sessionIds = sessions.map((item) => item._id);
        const filter = {
            session: sessionIds.length ? { $in: sessionIds } : { $in: [] },
            ...(req.query.studentId ? { student: req.query.studentId } : {})
        };
        const [records, allRecords] = await Promise.all([
            AttendanceRecord.find(filter).populate("student enrollment session").sort({ createdAt: -1 })
                .skip((pagination.page - 1) * pagination.limit).limit(pagination.limit),
            AttendanceRecord.find(filter).select("status session")
        ]);
        const overall = countAttendance(allRecords);
        const perSession = new Map();
        for (const record of allRecords) {
            const key = String(record.session && record.session._id ? record.session._id : record.session);
            if (!perSession.has(key)) perSession.set(key, []);
            perSession.get(key).push(record);
        }
        const trends = [...perSession].map(([sessionId, sessionRecords]) => {
            const session = sessions.find((item) => String(item._id) === sessionId);
            return {
                sessionId,
                date: session ? session.sessionDate : null,
                averageAttendance: countAttendance(sessionRecords).averageAttendance,
                totalRecords: sessionRecords.length
            };
        }).sort((left, right) => new Date(left.date) - new Date(right.date));
        const total = await AttendanceRecord.countDocuments(filter);
        return res.status(200).json({
            success: true,
            data: {
                averageAttendance: overall.averageAttendance,
                counts: overall.counts,
                trends: paginate(trends, pagination),
                records: {
                    data: records,
                    meta: {
                        page: pagination.page,
                        limit: pagination.limit,
                        total,
                        totalPages: Math.ceil(total / pagination.limit)
                    }
                }
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to calculate attendance analytics."
        });
    }
};

const getExaminationAnalytics = async (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination || !validateFilters(req.query, res)) return;
    try {
        const filter = { published: true };
        if (req.query.courseId) filter.course = req.query.courseId;
        if (req.query.semesterId) filter.semester = req.query.semesterId;
        if (req.query.department) {
            const courses = await Course.find({ department: req.query.department }).select("_id");
            const courseIds = courses.map((item) => item._id);
            if (req.query.courseId && !courseIds.some((id) => String(id) === req.query.courseId)) {
                return res.status(200).json({ success: true, data: paginate([], pagination) });
            }
            filter.course = { $in: courseIds };
        }
        const examinations = await Examination.find(filter).populate("course semester").sort({ examDate: -1 });
        const ids = examinations.map((item) => item._id);
        const grouped = ids.length
            ? await ExaminationResult.aggregate([
                { $match: { examination: { $in: ids } } },
                {
                    $lookup: {
                        from: "examinations",
                        localField: "examination",
                        foreignField: "_id",
                        as: "exam"
                    }
                },
                { $unwind: "$exam" },
                {
                    $group: {
                        _id: "$examination",
                        count: { $sum: 1 },
                        averageMarks: { $avg: "$marks" },
                        highestMarks: { $max: "$marks" },
                        lowestMarks: { $min: "$marks" },
                        passCount: {
                            $sum: {
                                $cond: [{ $gte: ["$marks", "$exam.passingMarks"] }, 1, 0]
                            }
                        }
                    }
                }
            ])
            : [];
        const byExam = new Map(grouped.map((item) => [String(item._id), item]));
        const performance = examinations.map((exam) => {
            const stats = byExam.get(String(exam._id));
            const count = stats ? stats.count : 0;
            const passed = stats ? stats.passCount : 0;
            return {
                examination: exam,
                resultCount: count,
                averageMarks: stats ? Math.round(stats.averageMarks * 100) / 100 : null,
                highestMarks: stats ? stats.highestMarks : null,
                lowestMarks: stats ? stats.lowestMarks : null,
                passRate: count ? Math.round((passed / count) * 10000) / 100 : null,
                failRate: count ? Math.round(((count - passed) / count) * 10000) / 100 : null
            };
        });
        return res.status(200).json({
            success: true,
            data: paginate(performance, pagination)
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to calculate examination analytics."
        });
    }
};

const getAcademicPerformanceAnalytics = async (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination || !validateFilters(req.query, res)) return;
    try {
        const examFilter = { published: true };
        if (req.query.semesterId) examFilter.semester = req.query.semesterId;
        if (req.query.courseId) examFilter.course = req.query.courseId;
        const examinations = await Examination.find(examFilter).select("_id maxMarks passingMarks");
        const examIds = examinations.map((item) => item._id);
        const results = examIds.length
            ? await ExaminationResult.find({ examination: { $in: examIds } })
                .populate({
                    path: "examination",
                    populate: { path: "semester" }
                })
                .populate("student")
                .sort({ createdAt: -1 })
            : [];
        const studentIds = [...new Set(
            results
                .filter((result) => result.student)
                .map((result) => String(result.student._id))
        )];
        const attendanceSessionFilter = {};
        if (req.query.courseId) attendanceSessionFilter.course = req.query.courseId;
        if (req.query.semesterId) attendanceSessionFilter.semester = req.query.semesterId;
        const attendanceSessions = studentIds.length
            ? await AttendanceSession.find(attendanceSessionFilter).select("_id")
            : [];
        const attendanceRecords = studentIds.length && attendanceSessions.length
            ? await AttendanceRecord.find({
                student: { $in: studentIds },
                session: { $in: attendanceSessions.map((session) => session._id) }
            }).select("student status")
            : [];
        const attendanceByStudent = new Map();
        for (const record of attendanceRecords) {
            if (!record.student) continue;
            const studentId = String(record.student._id || record.student);
            if (!attendanceByStudent.has(studentId)) {
                attendanceByStudent.set(studentId, {
                    present: 0,
                    absent: 0,
                    late: 0,
                    excused: 0
                });
            }
            const counts = attendanceByStudent.get(studentId);
            const status = record.status.toLowerCase();
            if (Object.prototype.hasOwnProperty.call(counts, status)) counts[status] += 1;
        }
        const grouped = new Map();
        for (const result of results) {
            if (!result.student || !result.examination) continue;
            const studentId = String(result.student._id);
            if (!grouped.has(studentId)) {
                grouped.set(studentId, {
                    student: result.student,
                    percentages: [],
                    failedAssessments: 0
                });
            }
            const row = grouped.get(studentId);
            row.percentages.push((result.marks / result.examination.maxMarks) * 100);
            if (result.marks < result.examination.passingMarks) row.failedAssessments += 1;
        }
        let performance = [...grouped.values()].map((item) => {
            const attendance = attendanceByStudent.get(String(item.student._id)) || {
                present: 0,
                absent: 0,
                late: 0,
                excused: 0
            };
            const attendanceSessions = attendance.present + attendance.absent + attendance.late;
            const attendanceRate = attendanceSessions
                ? Math.round(((attendance.present + attendance.late) / attendanceSessions) * 10000) / 100
                : null;
            const evidenceExists = item.percentages.length > 0 || attendanceSessions > 0;
            const riskLevel = !evidenceExists
                ? "INSUFFICIENT_DATA"
                : attendanceRate !== null && attendanceRate < 60 || item.failedAssessments >= 2
                    ? "HIGH"
                    : attendanceRate !== null && attendanceRate < 75 || item.failedAssessments > 0
                        ? "MEDIUM"
                        : "LOW";
            const riskIndicators = [];
            if (attendanceRate !== null && attendanceRate < 75) {
                riskIndicators.push("Low attendance");
            }
            if (item.failedAssessments > 0) {
                riskIndicators.push(`${item.failedAssessments} failed assessment(s)`);
            }
            return {
                student: item.student,
                assessmentCount: item.percentages.length,
                averageAssessmentPercentage: Math.round(
                    (item.percentages.reduce((sum, value) => sum + value, 0) / item.percentages.length) * 100
                ) / 100,
                failedAssessments: item.failedAssessments,
                attendanceRate,
                riskLevel,
                riskIndicators,
                gpa: null
            };
        });
        if (req.query.department) {
            performance = performance.filter((item) => item.student.department === req.query.department);
        }
        performance.sort((left, right) => (
            left.averageAssessmentPercentage - right.averageAssessmentPercentage
        ));
        const semesterGroups = new Map();
        for (const result of results) {
            const semester = result.examination && result.examination.semester;
            if (!semester) continue;
            const key = String(semester._id || semester);
            if (!semesterGroups.has(key)) {
                semesterGroups.set(key, { semester, percentages: [] });
            }
            semesterGroups.get(key).percentages.push(
                (result.marks / result.examination.maxMarks) * 100
            );
        }
        const semesterTrend = [...semesterGroups.values()]
            .map(({ semester, percentages }) => ({
                semester,
                averageAssessmentPercentage: Math.round(
                    (percentages.reduce((sum, value) => sum + value, 0) / percentages.length) * 100
                ) / 100
            }))
            .sort((left, right) => new Date(left.semester.startDate) - new Date(right.semester.startDate));
        return res.status(200).json({
            success: true,
            averageGpa: null,
            gpaUnavailableReason: "No grading-point mapping is configured for this system.",
            semesterTrend,
            data: paginate(performance, pagination)
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to calculate academic performance analytics."
        });
    }
};

module.exports = {
    getOverview,
    getEnrollmentAnalytics,
    getAttendanceAnalytics,
    getExaminationAnalytics,
    getAcademicPerformanceAnalytics
};
