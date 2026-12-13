const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Semester = require("../models/semester");
const Student = require("../models/student");

const referenceId = (reference) => (
    reference && reference._id ? reference._id : reference
);

const calculateScenario = async ({ studentId, semesterId, scenarios }) => {
    const student = await Student.findById(studentId);
    if (!student) {
        const error = new Error("Student not found.");
        error.statusCode = 404;
        throw error;
    }

    const semester = semesterId
        ? await Semester.findById(semesterId)
        : await Semester.findOne({ status: "Current" });
    if (!semester) {
        const error = new Error(semesterId ? "Semester not found." : "No current semester is configured.");
        error.statusCode = semesterId ? 404 : 422;
        throw error;
    }

    const enrollments = await Enrollment.find({
        student: studentId,
        semester: semester._id,
        status: "Active"
    }).populate("course");
    const enrolledCourses = new Map(
        enrollments.map((enrollment) => [String(referenceId(enrollment.course)), enrollment.course])
    );
    const unknownCourses = scenarios
        .map((scenario) => scenario.courseId)
        .filter((courseId) => !enrolledCourses.has(String(courseId)));
    if (unknownCourses.length) {
        const error = new Error(
            `Scenario courses must be active enrollments in the selected semester: ${unknownCourses.join(", ")}.`
        );
        error.statusCode = 422;
        throw error;
    }

    const hypotheticalCourses = scenarios.map((scenario) => {
        const course = enrolledCourses.get(String(scenario.courseId));
        return {
            courseId: course._id,
            courseCode: course.courseCode,
            courseName: course.courseName,
            creditHours: course.creditHours,
            scorePercent: scenario.scorePercent
        };
    });
    const weightedMarks = hypotheticalCourses.reduce(
        (sum, course) => sum + course.scorePercent * course.creditHours,
        0
    );
    const scenarioCredits = hypotheticalCourses.reduce(
        (sum, course) => sum + course.creditHours,
        0
    );

    const examinations = await Examination.find({
        semester: semester._id,
        published: true
    }).select("_id maxMarks");
    const results = examinations.length
        ? await ExaminationResult.find({
            student: studentId,
            examination: { $in: examinations.map((exam) => exam._id) }
        }).populate({
            path: "examination",
            populate: { path: "course" }
        })
        : [];
    const actualByCourse = new Map();
    for (const result of results) {
        const exam = result.examination;
        if (!exam || !exam.course) continue;
        const courseId = String(referenceId(exam.course));
        const course = enrolledCourses.get(courseId);
        if (!course) continue;
        if (!actualByCourse.has(courseId)) {
            actualByCourse.set(courseId, { course, weightedTotal: 0, credits: 0 });
        }
        const actual = actualByCourse.get(courseId);
        actual.weightedTotal += (result.marks / exam.maxMarks) * 100 * course.creditHours;
        actual.credits += course.creditHours;
    }
    const actualCredits = [...actualByCourse.values()].reduce((sum, item) => sum + item.credits, 0);
    const actualAverage = actualCredits
        ? Math.round(([
            ...actualByCourse.values()
        ].reduce((sum, item) => sum + item.weightedTotal, 0) / actualCredits) * 100) / 100
        : null;

    return {
        simulated: true,
        persisted: false,
        student: { _id: student._id, studentId: student.studentId, name: student.name },
        semester,
        scenario: {
            courses: hypotheticalCourses,
            projectedWeightedAveragePercentage: scenarioCredits
                ? Math.round((weightedMarks / scenarioCredits) * 100) / 100
                : null,
            scenarioCreditHours: scenarioCredits,
            projectedGpa: null,
            gpaUnavailableReason: "No grading-point mapping is configured for this system."
        },
        actualAcademicData: {
            source: "Published examination results stored for this student and semester.",
            publishedAssessmentAveragePercentage: actualAverage,
            gpa: null
        },
        notice: "Scenario values are hypothetical and are not saved to academic records."
    };
};

module.exports = { calculateScenario };
