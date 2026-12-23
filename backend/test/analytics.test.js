const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const AttendanceRecord = require("../models/attendanceRecord");
const AttendanceSession = require("../models/attendanceSession");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Semester = require("../models/semester");
const Student = require("../models/student");
const analyticsRoutes = require("../routes/analyticsRoutes");

const original = {
    studentCount: Student.countDocuments,
    studentFind: Student.find,
    studentFindById: Student.findById,
    studentAggregate: Student.aggregate,
    courseCount: Course.countDocuments,
    courseFind: Course.find,
    enrollmentCount: Enrollment.countDocuments,
    enrollmentAggregate: Enrollment.aggregate,
    sessionFind: AttendanceSession.find,
    attendanceFind: AttendanceRecord.find,
    attendanceCount: AttendanceRecord.countDocuments,
    examFind: Examination.find,
    resultAggregate: ExaminationResult.aggregate,
    resultFind: ExaminationResult.find
};

const query = (value) => ({
    populate() {
        return this;
    },
    sort() {
        return this;
    },
    select() {
        return this;
    },
    lean() {
        return Promise.resolve(value);
    },
    skip() {
        return this;
    },
    limit() {
        return this;
    },
    then(resolve, reject) {
        return Promise.resolve(value).then(resolve, reject);
    }
});

let data;
let ids;
let server;
let baseUrl;

const request = async (path) => {
    const response = await fetch(`${baseUrl}${path}`);
    return { status: response.status, body: await response.json() };
};

before(async () => {
    ids = {
        student: new mongoose.Types.ObjectId(),
        course: new mongoose.Types.ObjectId(),
        semester: new mongoose.Types.ObjectId(),
        exam: new mongoose.Types.ObjectId(),
        session: new mongoose.Types.ObjectId()
    };
    const student = new Student({
        _id: ids.student,
        name: "Analytics Student",
        email: "analytics@example.edu",
        studentId: "ANL-001",
        department: "Computer Science",
        semester: 2
    });
    const course = new Course({
        _id: ids.course,
        courseCode: "ANL101",
        courseName: "Analytics Course",
        department: "Computer Science",
        creditHours: 3,
        semester: 2,
        academicYear: "2026-2027"
    });
    const semester = new Semester({
        _id: ids.semester,
        name: "Fall",
        academicYear: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2026-12-20",
        enrollmentStartDate: "2026-08-01",
        enrollmentEndDate: "2026-09-15"
    });
    const exam = new Examination({
        _id: ids.exam,
        course: ids.course,
        semester: ids.semester,
        title: "Published test",
        examDate: "2026-10-01",
        maxMarks: 100,
        passingMarks: 50,
        published: true
    });
    const attendanceSession = new AttendanceSession({
        _id: ids.session,
        course: ids.course,
        semester: ids.semester,
        sessionDate: "2026-09-10",
        title: "Lecture"
    });
    data = {
        student,
        course,
        semester,
        exam,
        session: attendanceSession,
        attendance: [
            { status: "PRESENT", session: ids.session },
            { status: "PRESENT", session: ids.session },
            { status: "ABSENT", session: ids.session },
            { status: "EXCUSED", session: ids.session }
        ],
        results: [
            { student, examination: { ...exam.toObject(), semester }, marks: 80 },
            { student, examination: { ...exam.toObject(), semester }, marks: 40 }
        ]
    };

    Student.countDocuments = async () => 1;
    Student.find = () => query([]);
    Student.findById = () => query(null);
    Student.aggregate = async () => [
        { _id: "Computer Science", count: 1 },
        { _id: "Data Science", count: 2 }
    ];
    Course.countDocuments = async () => 1;
    Course.find = () => query([course]);
    Enrollment.countDocuments = async (filter) => filter.status === "Active" ? 2 : 3;
    Enrollment.aggregate = async (pipeline) => (
        pipeline.some((stage) => stage.$group && stage.$group._id === "$course")
            ? [
                { courseId: ids.course, courseCode: "ANL101", courseName: "Analytics Course", count: 2 },
                { courseId: new mongoose.Types.ObjectId(), courseCode: "ANL102", courseName: "Other", count: 1 }
            ]
            : pipeline.some((stage) => stage.$group && stage.$group._id === "$course.department")
                ? [
                    { _id: "Computer Science", count: 2 },
                    { _id: "Data Science", count: 1 }
                ]
            : [{ semesterId: ids.semester, name: "Fall", academicYear: "2026-2027", count: 2 }]
    );
    AttendanceSession.find = () => query([attendanceSession]);
    AttendanceRecord.find = () => query(data.attendance);
    AttendanceRecord.countDocuments = async () => 4;
    Examination.find = () => query([exam]);
    ExaminationResult.aggregate = async () => [{
        _id: ids.exam,
        count: 2,
        averageMarks: 60,
        highestMarks: 80,
        lowestMarks: 40,
        passCount: 1
    }];
    ExaminationResult.find = () => query(data.results);

    const app = express();
    app.use("/api/analytics", analyticsRoutes);
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
    Student.countDocuments = original.studentCount;
    Student.find = original.studentFind;
    Student.findById = original.studentFindById;
    Student.aggregate = original.studentAggregate;
    Course.countDocuments = original.courseCount;
    Course.find = original.courseFind;
    Enrollment.countDocuments = original.enrollmentCount;
    Enrollment.aggregate = original.enrollmentAggregate;
    AttendanceSession.find = original.sessionFind;
    AttendanceRecord.find = original.attendanceFind;
    AttendanceRecord.countDocuments = original.attendanceCount;
    Examination.find = original.examFind;
    ExaminationResult.aggregate = original.resultAggregate;
    ExaminationResult.find = original.resultFind;
});

test("Analytics APIs return persisted metrics, trends, filters, and pagination", async () => {
    const overview = await request("/api/analytics/overview?page=1&limit=1");
    assert.equal(overview.status, 200);
    assert.equal(overview.body.data.totalStudents, 1);
    assert.equal(overview.body.data.activeCourses, 1);
    assert.equal(overview.body.data.totalEnrollments, 3);
    assert.equal(overview.body.data.activeEnrollments, 2);
    assert.equal(overview.body.data.averageAttendance, 66.67);
    assert.equal(overview.body.data.averageGpa, null);
    assert.equal(overview.body.data.courseEnrollmentDistribution.meta.total, 2);
    assert.equal(overview.body.data.courseEnrollmentDistribution.data.length, 1);
    assert.deepEqual(
        overview.body.data.departmentEnrollmentDistribution.data.map((item) => [item._id, item.count]),
        [["Computer Science", 2], ["Data Science", 1]]
    );

    const enrollments = await request("/api/analytics/enrollments?page=1&limit=1");
    assert.equal(enrollments.body.data.courseDistribution.meta.total, 2);
    const attendance = await request("/api/analytics/attendance?courseId=" + ids.course);
    assert.equal(attendance.status, 200);
    assert.equal(attendance.body.data.counts.PRESENT, 2);
    assert.equal(attendance.body.data.records.meta.total, 4);

    const examinations = await request("/api/analytics/examinations");
    assert.equal(examinations.status, 200);
    assert.equal(examinations.body.data.data[0].passRate, 50);
    assert.equal(examinations.body.data.data[0].averageMarks, 60);
    const performance = await request("/api/analytics/performance");
    assert.equal(performance.status, 200);
    assert.equal(performance.body.averageGpa, null);
    assert.equal(performance.body.data.data[0].assessmentCount, 2);
    const trendOnly = await request("/api/analytics/performance?summaryOnly=true");
    assert.equal(trendOnly.status, 200);
    assert.deepEqual(trendOnly.body.data.data, []);
    assert.equal(trendOnly.body.semesterTrend[0].averageAssessmentPercentage, 60);
    assert.equal(JSON.stringify(trendOnly.body).includes("Analytics Student"), false);
    assert.equal((await request("/api/analytics/performance?summaryOnly=perhaps")).status, 400);
    assert.equal((await request("/api/analytics/overview?page=0")).status, 400);
    assert.equal((await request("/api/analytics/attendance?courseId=invalid")).status, 400);
});
