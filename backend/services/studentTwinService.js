const AttendanceRecord = require("../models/attendanceRecord");
const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Student = require("../models/student");

const referenceId = (reference) => (
    reference && reference._id ? reference._id : reference
);

const calculateAttendance = (records) => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const record of records) {
        const key = record.status.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(counts, key)) counts[key] += 1;
    }
    const denominator = counts.present + counts.absent + counts.late;
    return {
        ...counts,
        totalSessions: records.length,
        attendanceRate: denominator
            ? Math.round(((counts.present + counts.late) / denominator) * 10000) / 100
            : null
    };
};

const buildStudentTwin = async (studentId) => {
    const student = await Student.findById(studentId);
    if (!student) return null;

    const [enrollments, attendanceRecords, publishedExaminations] = await Promise.all([
        Enrollment.find({ student: studentId }).populate("course semester").sort({ enrolledAt: 1 }),
        AttendanceRecord.find({ student: studentId }).populate({
            path: "session",
            populate: [{ path: "course" }, { path: "semester" }]
        }).sort({ createdAt: 1 }),
        Examination.find({ published: true }).select("_id course semester")
    ]);

    const publishedIds = publishedExaminations.map((item) => item._id);
    const results = publishedIds.length
        ? await ExaminationResult.find({
            student: studentId,
            examination: { $in: publishedIds }
        }).populate({
            path: "examination",
            populate: [{ path: "course" }, { path: "semester" }]
        }).sort({ createdAt: 1 })
        : [];

    const attendance = calculateAttendance(attendanceRecords);
    const resultRows = results.filter((result) => result.examination).map((result) => ({
        examination: result.examination,
        marks: result.marks,
        maxMarks: result.examination.maxMarks,
        passingMarks: result.examination.passingMarks,
        percentage: Math.round((result.marks / result.examination.maxMarks) * 10000) / 100,
        passed: result.marks >= result.examination.passingMarks,
        grade: result.grade || null
    }));

    const semesterMap = new Map();
    const ensureSemester = (semester) => {
        const id = referenceId(semester);
        if (!id) return null;
        const key = String(id);
        if (!semesterMap.has(key)) {
            semesterMap.set(key, {
                semester,
                enrollments: [],
                resultPercentages: [],
                attendanceRecords: []
            });
        }
        return semesterMap.get(key);
    };

    for (const enrollment of enrollments) {
        const summary = ensureSemester(enrollment.semester);
        if (summary) summary.enrollments.push(enrollment);
    }
    for (const result of results) {
        if (result.examination) {
            const summary = ensureSemester(result.examination.semester);
            if (summary) {
                summary.resultPercentages.push(
                    (result.marks / result.examination.maxMarks) * 100
                );
            }
        }
    }
    for (const record of attendanceRecords) {
        if (record.session && record.session.semester) {
            const summary = ensureSemester(record.session.semester);
            if (summary) summary.attendanceRecords.push(record);
        }
    }

    const semesterPerformance = [...semesterMap.values()]
        .sort((left, right) => (
            new Date(left.semester.startDate) - new Date(right.semester.startDate)
        ))
        .map((item) => {
            const percentages = item.resultPercentages;
            const attendanceSummary = calculateAttendance(item.attendanceRecords);
            return {
                semester: item.semester,
                enrollmentCount: item.enrollments.length,
                publishedAssessmentCount: percentages.length,
                averageAssessmentPercentage: percentages.length
                    ? Math.round((percentages.reduce((sum, value) => sum + value, 0) / percentages.length) * 100) / 100
                    : null,
                attendanceRate: attendanceSummary.attendanceRate,
                gpa: null
            };
        });

    const currentEnrollments = enrollments.filter((item) => item.status === "Active");
    const completedCreditHours = enrollments
        .filter((item) => item.status === "Completed" && item.course)
        .reduce((sum, item) => sum + item.course.creditHours, 0);
    const incompleteAssessments = [];
    for (const enrollment of currentEnrollments) {
        const courseId = referenceId(enrollment.course);
        const semesterId = referenceId(enrollment.semester);
        const assessments = publishedExaminations.filter((exam) => (
            String(referenceId(exam.course)) === String(courseId)
            && String(referenceId(exam.semester)) === String(semesterId)
        ));
        for (const exam of assessments) {
            const hasResult = results.some((result) => (
                String(referenceId(result.examination)) === String(exam._id)
            ));
            if (!hasResult) incompleteAssessments.push(exam);
        }
    }

    const failedAssessments = resultRows.filter((result) => !result.passed).length;
    const riskIndicators = [];
    if (attendance.attendanceRate !== null && attendance.attendanceRate < 75) {
        riskIndicators.push({
            type: "LOW_ATTENDANCE",
            value: attendance.attendanceRate,
            reason: "Recorded attendance is below 75%."
        });
    }
    if (failedAssessments > 0) {
        riskIndicators.push({
            type: "FAILED_ASSESSMENTS",
            value: failedAssessments,
            reason: `${failedAssessments} published assessment result(s) are below their recorded passing marks.`
        });
    }
    if (incompleteAssessments.length > 0) {
        riskIndicators.push({
            type: "INCOMPLETE_ASSESSMENTS",
            value: incompleteAssessments.length,
            reason: "A published assessment has no recorded result for an active enrollment."
        });
    }
    const hasEvidence = attendance.totalSessions > 0 || resultRows.length > 0;
    const riskLevel = !hasEvidence
        ? "INSUFFICIENT_DATA"
        : (attendance.attendanceRate !== null && attendance.attendanceRate < 60)
            || failedAssessments >= 2
            ? "HIGH"
            : riskIndicators.length > 0
                ? "MEDIUM"
                : "LOW";

    const trendPoints = semesterPerformance
        .filter((item) => item.averageAssessmentPercentage !== null)
        .map((item) => ({
            semester: item.semester,
            averageAssessmentPercentage: item.averageAssessmentPercentage
        }));
    const firstTrend = trendPoints[0];
    const lastTrend = trendPoints[trendPoints.length - 1];
    const trend = trendPoints.length < 2
        ? { direction: "INSUFFICIENT_DATA", change: null, points: trendPoints }
        : {
            direction: lastTrend.averageAssessmentPercentage > firstTrend.averageAssessmentPercentage
                ? "IMPROVING"
                : lastTrend.averageAssessmentPercentage < firstTrend.averageAssessmentPercentage
                    ? "DECLINING"
                    : "STABLE",
            change: Math.round((lastTrend.averageAssessmentPercentage - firstTrend.averageAssessmentPercentage) * 100) / 100,
            points: trendPoints
        };

    return {
        student,
        academic: {
            currentCgpa: null,
            gpaAvailable: false,
            gpaUnavailableReason: "No grading-point mapping is configured for this system.",
            completedCourseCreditHours: completedCreditHours,
            semesterPerformance
        },
        currentCourses: currentEnrollments,
        attendance: {
            ...attendance,
            courseSummaries: summarizeAttendanceByCourse(attendanceRecords)
        },
        examinations: {
            publishedResults: resultRows,
            averageAssessmentPercentage: resultRows.length
                ? Math.round((resultRows.reduce((sum, result) => sum + result.percentage, 0) / resultRows.length) * 100) / 100
                : null,
            failedAssessmentCount: failedAssessments,
            incompleteAssessments
        },
        progress: {
            completedCourseCreditHours: completedCreditHours,
            currentCourseCount: currentEnrollments.length,
            degreeCompletionPercentage: null,
            unavailableReason: "Program credit requirements are not stored."
        },
        trend,
        risk: {
            level: riskLevel,
            indicators: riskIndicators,
            method: "Rule-based indicators from recorded attendance and published examination results."
        }
    };
};

const summarizeAttendanceByCourse = (records) => {
    const grouped = new Map();
    for (const record of records) {
        if (!record.session || !record.session.course) continue;
        const course = record.session.course;
        const semester = record.session.semester;
        const key = `${referenceId(course)}:${referenceId(semester)}`;
        if (!grouped.has(key)) grouped.set(key, { course, semester, records: [] });
        grouped.get(key).records.push(record);
    }
    return [...grouped.values()].map(({ course, semester, records: courseRecords }) => ({
        course,
        semester,
        ...calculateAttendance(courseRecords)
    }));
};

module.exports = { buildStudentTwin };
