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
const twinRoutes = require("../routes/twinRoutes");

const original = {
    studentFindById: Student.findById,
    enrollmentFind: Enrollment.find,
    attendanceFind: AttendanceRecord.find,
    examinationFind: Examination.find,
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
    then(resolve, reject) {
        return Promise.resolve(value).then(resolve, reject);
    }
});

const same = (left, right) => String(left) === String(right);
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
        student: new mongoose.Types.ObjectId().toString(),
        missingStudent: new mongoose.Types.ObjectId().toString()
    };
    const course = new Course({
        _id: new mongoose.Types.ObjectId(),
        courseCode: "TWN101",
        courseName: "Twin Test",
        department: "Computer Science",
        creditHours: 3,
        semester: 1,
        academicYear: "2026-2027"
    });
    const semester = new Semester({
        _id: new mongoose.Types.ObjectId(),
        name: "Fall",
        academicYear: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2026-12-20",
        enrollmentStartDate: "2026-08-01",
        enrollmentEndDate: "2026-09-15"
    });
    const publishedExam = new Examination({
        _id: new mongoose.Types.ObjectId(),
        course: course._id,
        semester: semester._id,
        title: "Published",
        examDate: "2026-10-01",
        maxMarks: 100,
        passingMarks: 50,
        published: true
    });
    const unpublishedExam = new Examination({
        _id: new mongoose.Types.ObjectId(),
        course: course._id,
        semester: semester._id,
        title: "Unpublished",
        examDate: "2026-11-01",
        maxMarks: 100,
        passingMarks: 50,
        published: false
    });
    const incompleteExam = new Examination({
        _id: new mongoose.Types.ObjectId(),
        course: course._id,
        semester: semester._id,
        title: "Published without a result",
        examDate: "2026-11-15",
        maxMarks: 100,
        passingMarks: 50,
        published: true
    });
    const attendanceSession = new AttendanceSession({
        _id: new mongoose.Types.ObjectId(),
        course: course._id,
        semester: semester._id,
        sessionDate: "2026-09-10",
        title: "Lecture"
    });
    const student = new Student({
        _id: ids.student,
        name: "Twin Student",
        email: "twin@example.edu",
        studentId: "TWIN-001",
        department: "Computer Science",
        semester: 1
    });
    data = {
        student,
        course,
        semester,
        publishedExam,
        unpublishedExam,
        incompleteExam,
        attendanceSession,
        enrollment: {
            _id: new mongoose.Types.ObjectId(),
            student: student._id,
            course,
            semester,
            status: "Active"
        },
        attendance: [
            { student: student._id, session: attendanceSession, status: "PRESENT" },
            { student: student._id, session: attendanceSession, status: "ABSENT" }
        ],
        results: [
            { student: student._id, examination: publishedExam, marks: 80, grade: "A-" },
            { student: student._id, examination: unpublishedExam, marks: 100, grade: "A+" }
        ]
    };
    Student.findById = (id) => query(same(id, student._id) ? student : null);
    Enrollment.find = () => query([data.enrollment]);
    AttendanceRecord.find = () => query(data.attendance);
    Examination.find = (filter) => query(filter.published
        ? [publishedExam, incompleteExam]
        : [publishedExam, incompleteExam, unpublishedExam]);
    ExaminationResult.find = (filter) => query(data.results.filter((result) => (
        same(result.student, filter.student)
        && filter.examination.$in.some((id) => same(id, result.examination._id))
    )));

    const app = express();
    app.use("/api/twin", twinRoutes);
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
    Student.findById = original.studentFindById;
    Enrollment.find = original.enrollmentFind;
    AttendanceRecord.find = original.attendanceFind;
    Examination.find = original.examinationFind;
    ExaminationResult.find = original.resultFind;
});

test("Digital twin exposes six real-data endpoints without inventing GPA", async () => {
    const endpoints = [
        "",
        "/profile",
        "/courses",
        "/performance",
        "/attendance",
        "/history"
    ];
    for (const suffix of endpoints) {
        const response = await request(`/api/twin/${ids.student}${suffix}`);
        assert.equal(response.status, 200, suffix);
        assert.equal(response.body.success, true);
    }

    const twin = (await request(`/api/twin/${ids.student}`)).body.data;
    assert.equal(twin.academic.currentCgpa, null);
    assert.equal(twin.academic.gpaAvailable, false);
    assert.equal(twin.attendance.attendanceRate, 50);
    assert.equal(twin.examinations.publishedResults.length, 1);
    assert.equal(twin.examinations.averageAssessmentPercentage, 80);
    assert.equal(twin.examinations.publishedResults[0].marks, 80);
    assert.equal(twin.examinations.incompleteAssessments.length, 1);
    assert.equal(twin.academic.semesterPerformance[0].averageAssessmentPercentage, 80);
    assert.equal(twin.risk.level, "HIGH");
    assert.equal((await request("/api/twin/invalid-id")).status, 400);
    assert.equal((await request(`/api/twin/${ids.missingStudent}`)).status, 404);
});
