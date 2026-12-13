const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Semester = require("../models/semester");
const Student = require("../models/student");
const simulatorRoutes = require("../routes/simulatorRoutes");

const original = {
    studentFindById: Student.findById,
    semesterFindById: Semester.findById,
    semesterFindOne: Semester.findOne,
    enrollmentFind: Enrollment.find,
    examFind: Examination.find,
    resultFind: ExaminationResult.find
};

const query = (value) => ({
    populate() {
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

const request = async (method, path, body) => {
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
};

before(async () => {
    ids = {
        student: new mongoose.Types.ObjectId(),
        semester: new mongoose.Types.ObjectId(),
        courseOne: new mongoose.Types.ObjectId(),
        courseTwo: new mongoose.Types.ObjectId(),
        unregisteredCourse: new mongoose.Types.ObjectId()
    };
    const student = new Student({
        _id: ids.student,
        name: "Simulator Student",
        email: "simulator@example.edu",
        studentId: "SIM-001",
        department: "Computer Science",
        semester: 3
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
    const courseOne = new Course({
        _id: ids.courseOne,
        courseCode: "SIM101",
        courseName: "Simulator One",
        department: "Computer Science",
        creditHours: 3,
        semester: 3,
        academicYear: "2026-2027"
    });
    const courseTwo = new Course({
        _id: ids.courseTwo,
        courseCode: "SIM102",
        courseName: "Simulator Two",
        department: "Computer Science",
        creditHours: 4,
        semester: 3,
        academicYear: "2026-2027"
    });
    const examOne = new Examination({
        _id: new mongoose.Types.ObjectId(),
        course: courseOne._id,
        semester: semester._id,
        title: "Exam 1",
        examDate: "2026-10-01",
        maxMarks: 100,
        passingMarks: 50,
        published: true
    });
    const examTwo = new Examination({
        _id: new mongoose.Types.ObjectId(),
        course: courseTwo._id,
        semester: semester._id,
        title: "Exam 2",
        examDate: "2026-11-01",
        maxMarks: 100,
        passingMarks: 50,
        published: true
    });
    data = {
        student,
        semester,
        courses: [courseOne, courseTwo],
        enrollments: [
            { student: ids.student, semester: ids.semester, course: courseOne },
            { student: ids.student, semester: ids.semester, course: courseTwo }
        ],
        exams: [examOne, examTwo],
        results: [
            { student: ids.student, examination: { ...examOne.toObject(), course: courseOne }, marks: 75 },
            { student: ids.student, examination: { ...examTwo.toObject(), course: courseTwo }, marks: 60 }
        ]
    };
    Student.findById = (id) => query(same(id, ids.student) ? student : null);
    Semester.findById = (id) => query(same(id, ids.semester) ? semester : null);
    Semester.findOne = () => query(semester);
    Enrollment.find = () => query(data.enrollments);
    Examination.find = () => query(data.exams);
    ExaminationResult.find = () => query(data.results);

    const app = express();
    app.use(express.json());
    app.use("/api/simulator", simulatorRoutes);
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
    Semester.findById = original.semesterFindById;
    Semester.findOne = original.semesterFindOne;
    Enrollment.find = original.enrollmentFind;
    Examination.find = original.examFind;
    ExaminationResult.find = original.resultFind;
});

test("Simulator calculates weighted hypothetical results without persisting them", async () => {
    const response = await request("POST", "/api/simulator/calculate", {
        studentId: ids.student,
        semesterId: ids.semester,
        scenarios: [
            { courseId: ids.courseOne.toString(), scorePercent: 80 },
            { courseId: ids.courseTwo.toString(), scorePercent: 90 }
        ]
    });
    assert.equal(response.status, 200);
    assert.equal(response.body.data.simulated, true);
    assert.equal(response.body.data.persisted, false);
    assert.equal(response.body.data.scenario.projectedWeightedAveragePercentage, 85.71);
    assert.equal(response.body.data.scenario.projectedGpa, null);
    assert.equal(response.body.data.actualAcademicData.publishedAssessmentAveragePercentage, 66.43);
    assert.match(response.body.data.notice, /not saved/i);
    assert.equal(data.results.length, 2);

    assert.equal((await request("POST", "/api/simulator/calculate", {
        studentId: ids.student,
        semesterId: ids.semester,
        scenarios: [{ courseId: ids.courseOne.toString(), scorePercent: 101 }]
    })).status, 400);
    assert.equal((await request("POST", "/api/simulator/calculate", {
        studentId: ids.student,
        semesterId: ids.semester,
        scenarios: [
            { courseId: ids.courseOne.toString(), scorePercent: 50 },
            { courseId: ids.courseOne.toString(), scorePercent: 70 }
        ]
    })).status, 400);
    assert.equal((await request("POST", "/api/simulator/calculate", {
        studentId: ids.student,
        semesterId: ids.semester,
        scenarios: [{ courseId: ids.unregisteredCourse.toString(), scorePercent: 70 }]
    })).status, 422);
    assert.equal((await request("POST", "/api/simulator/calculate", {
        studentId: "invalid-id",
        scenarios: [{ courseId: ids.courseOne.toString(), scorePercent: 70 }]
    })).status, 400);
    assert.equal((await request("POST", "/api/simulator/calculate", {
        studentId: ids.student,
        scenarios: [{ courseId: ids.courseOne.toString(), scorePercent: 70 }]
    })).status, 200);
});
