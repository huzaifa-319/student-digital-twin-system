const assert = require("node:assert/strict");
const dns = require("node:dns");
const { test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config({ quiet: true });

const Student = require("../models/student");
const Course = require("../models/course");
const Semester = require("../models/semester");
const Enrollment = require("../models/enrollment");
const AttendanceSession = require("../models/attendanceSession");
const AttendanceRecord = require("../models/attendanceRecord");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const studentRoutes = require("../routes/studentRoutes");
const courseRoutes = require("../routes/courseRoutes");
const semesterRoutes = require("../routes/semesterRoutes");
const enrollmentRoutes = require("../routes/enrollmentRoutes");
const attendanceRoutes = require("../routes/attendanceRoutes");
const examinationRoutes = require("../routes/examinationRoutes");
const resultRoutes = require("../routes/examinationResultRoutes");
const twinRoutes = require("../routes/twinRoutes");
const analyticsRoutes = require("../routes/analyticsRoutes");
const recommendationRoutes = require("../routes/recommendationRoutes");
const simulatorRoutes = require("../routes/simulatorRoutes");

const enabled = process.env.SDTS_ATLAS_INTEGRATION === "1";
const models = [
    Student,
    Course,
    Semester,
    Enrollment,
    AttendanceSession,
    AttendanceRecord,
    Examination,
    ExaminationResult
];

const apiRequest = async (baseUrl, method, path, body) => {
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    let responseBody;
    try {
        responseBody = text ? JSON.parse(text) : undefined;
    } catch {
        responseBody = text;
    }
    return { status: response.status, body: responseBody };
};

const assertStatus = (response, expectedStatus) => {
    assert.equal(
        response.status,
        expectedStatus,
        JSON.stringify(response.body)
    );
    if (response.body && typeof response.body === "object") {
        assert.equal(response.body.success, expectedStatus < 400);
    }
    return response.body;
};

test("Atlas-backed integration: all SDTS data modules and API relationships", {
    skip: !enabled && "Set SDTS_ATLAS_INTEGRATION=1 to run against the configured Atlas URI.",
    timeout: 180000
}, async () => {
    assert.ok(process.env.MONGO_URI, "MONGO_URI must be configured in backend/.env.");

    dns.setServers(["8.8.8.8", "1.1.1.1"]);
    const databaseName = `sdts_it_${process.pid.toString(36)}_${Date.now().toString(36)}`;
    let server;
    let baseUrl;
    let connected = false;

    try {
        await mongoose.connect(process.env.MONGO_URI, {
            dbName: databaseName,
            serverSelectionTimeoutMS: 20000,
            connectTimeoutMS: 20000
        });
        connected = true;
        assert.equal(mongoose.connection.name, databaseName);
        await Promise.all(models.map((model) => model.init()));

        const app = express();
        app.use(express.json());
        app.use("/api/students", studentRoutes);
        app.use("/api/courses", courseRoutes);
        app.use("/api/semesters", semesterRoutes);
        app.use("/api/enrollments", enrollmentRoutes);
        app.use("/api/attendance", attendanceRoutes);
        app.use("/api/examinations", examinationRoutes);
        app.use("/api/results", resultRoutes);
        app.use("/api/twin", twinRoutes);
        app.use("/api/analytics", analyticsRoutes);
        app.use("/api/recommendations", recommendationRoutes);
        app.use("/api/simulator", simulatorRoutes);

        server = app.listen(0, "127.0.0.1");
        await new Promise((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });
        baseUrl = `http://127.0.0.1:${server.address().port}/api`;

        const now = new Date();
        const day = (offset) => {
            const date = new Date(now);
            date.setUTCDate(date.getUTCDate() + offset);
            return date.toISOString().slice(0, 10);
        };
        const studentOne = assertStatus(await apiRequest(baseUrl, "POST", "/students/register", {
            name: "Atlas Audit One",
            email: `atlas-one-${process.pid}@example.test`,
            studentId: `ATLAS-${process.pid}-1`,
            department: "Integration Testing",
            semester: 2
        }), 201).data;
        const studentTwo = assertStatus(await apiRequest(baseUrl, "POST", "/students/register", {
            name: "Atlas Audit Two",
            email: `atlas-two-${process.pid}@example.test`,
            studentId: `ATLAS-${process.pid}-2`,
            department: "Integration Testing",
            semester: 2
        }), 201).data;

        const course = assertStatus(await apiRequest(baseUrl, "POST", "/courses", {
            courseCode: `AT${String(process.pid).slice(-3)}`,
            courseName: "Atlas Integration Course",
            department: "Integration Testing",
            creditHours: 3,
            semester: 2,
            academicYear: "2026-2027",
            capacity: 2
        }), 201).data;
        const semester = assertStatus(await apiRequest(baseUrl, "POST", "/semesters", {
            name: `Atlas Audit ${process.pid}`,
            academicYear: "2026-2027",
            startDate: day(-30),
            endDate: day(90),
            enrollmentStartDate: day(-10),
            enrollmentEndDate: day(10),
            status: "Current"
        }), 201).data;

        const studentsList = assertStatus(await apiRequest(baseUrl, "GET", "/students"), 200);
        assert.ok(studentsList.data.some((item) => item._id === studentOne._id));
        assertStatus(await apiRequest(baseUrl, "GET", `/students/${studentOne._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "GET", "/students/invalid-id"), 400);
        assertStatus(await apiRequest(baseUrl, "GET", `/students/${new mongoose.Types.ObjectId()}`), 404);
        assertStatus(await apiRequest(baseUrl, "GET", "/courses"), 200);
        assert.equal(assertStatus(await apiRequest(baseUrl, "GET", `/courses/${course._id}`), 200).data.courseCode, course.courseCode);
        assertStatus(await apiRequest(baseUrl, "PUT", `/courses/${course._id}`, {
            instructor: "Atlas Test Instructor"
        }), 200);
        assertStatus(await apiRequest(baseUrl, "GET", "/semesters"), 200);
        assert.equal(assertStatus(await apiRequest(baseUrl, "GET", "/semesters/current"), 200).data._id, semester._id);
        assertStatus(await apiRequest(baseUrl, "GET", `/semesters/${semester._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "PUT", `/semesters/${semester._id}`, {
            name: `Atlas Audit Updated ${process.pid}`
        }), 200);
        assertStatus(await apiRequest(baseUrl, "GET", "/semesters/invalid-id"), 400);

        const enrollmentOneBody = {
            studentId: studentOne._id,
            courseId: course._id,
            semesterId: semester._id,
            enrolledAt: day(0)
        };
        const enrollmentOne = assertStatus(await apiRequest(
            baseUrl, "POST", "/enrollments", enrollmentOneBody
        ), 201).data;
        const enrollmentTwo = assertStatus(await apiRequest(baseUrl, "POST", "/enrollments", {
            ...enrollmentOneBody,
            studentId: studentTwo._id
        }), 201).data;
        assert.equal((await Course.findById(course._id)).enrolledStudents, 2);
        const byStudent = assertStatus(await apiRequest(
            baseUrl, "GET", `/enrollments/student/${studentOne._id}`
        ), 200);
        assert.equal(byStudent.count, 1);
        assert.equal(String(byStudent.data[0].student._id), studentOne._id);
        assertStatus(await apiRequest(baseUrl, "GET", "/enrollments"), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/enrollments/${enrollmentOne._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/enrollments/course/${course._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/enrollments/semester/${semester._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "POST", "/enrollments", enrollmentOneBody), 409);

        const attendanceSession = assertStatus(await apiRequest(baseUrl, "POST", "/attendance/sessions", {
            courseId: course._id,
            semesterId: semester._id,
            sessionDate: day(0),
            title: "Atlas audit session"
        }), 201).data;
        assertStatus(await apiRequest(baseUrl, "GET", "/attendance/sessions"), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/attendance/sessions/${attendanceSession._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "PUT", `/attendance/sessions/${attendanceSession._id}`, {
            notes: "Updated from Atlas integration test"
        }), 200);
        assertStatus(await apiRequest(baseUrl, "POST", `/attendance/sessions/${attendanceSession._id}/records`, [
            { studentId: studentOne._id, status: "PRESENT" },
            { studentId: studentTwo._id, status: "ABSENT" }
        ]), 200);
        const attendanceList = assertStatus(await apiRequest(
            baseUrl, "GET", `/attendance/records?sessionId=${attendanceSession._id}`
        ), 200);
        assert.equal(attendanceList.count, 2);
        assertStatus(await apiRequest(baseUrl, "GET", `/attendance/history/students/${studentOne._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/attendance/history/courses/${course._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/attendance/summary/${studentOne._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/attendance/reports?courseId=${course._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "PUT", `/attendance/records/${attendanceList.data[0]._id}`, {
            note: "Verified through Atlas"
        }), 200);

        const examination = assertStatus(await apiRequest(baseUrl, "POST", "/examinations", {
            courseId: course._id,
            semesterId: semester._id,
            title: "Atlas Integration Assessment",
            examDate: day(1),
            maxMarks: 100,
            passingMarks: 50
        }), 201).data;
        assertStatus(await apiRequest(baseUrl, "GET", "/examinations"), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/examinations/${examination._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "PUT", `/examinations/${examination._id}`, {
            title: "Atlas Integration Assessment Updated"
        }), 200);
        const resultOne = assertStatus(await apiRequest(baseUrl, "POST", "/results", {
            examId: examination._id,
            studentId: studentOne._id,
            marks: 82,
            grade: "A-"
        }), 201).data;
        assertStatus(await apiRequest(baseUrl, "POST", "/results/bulk", {
            examId: examination._id,
            results: [{ studentId: studentTwo._id, marks: 45, grade: "F" }]
        }), 201);
        assertStatus(await apiRequest(baseUrl, "GET", `/results/examination/${examination._id}`), 404);
        assertStatus(await apiRequest(baseUrl, "GET", `/results/${resultOne._id}`), 404);
        assertStatus(await apiRequest(baseUrl, "PUT", `/results/${resultOne._id}`, {
            marks: 85
        }), 200);
        assertStatus(await apiRequest(baseUrl, "PUT", `/examinations/${examination._id}/publish`), 200);
        assert.equal(assertStatus(await apiRequest(
            baseUrl, "GET", `/results/examination/${examination._id}`
        ), 200).count, 2);
        assert.equal(assertStatus(await apiRequest(
            baseUrl, "GET", `/results/student/${studentOne._id}`
        ), 200).count, 1);
        assertStatus(await apiRequest(baseUrl, "GET", `/results/${resultOne._id}`), 200);
        const examStats = assertStatus(await apiRequest(
            baseUrl, "GET", `/examinations/${examination._id}/statistics`
        ), 200).data;
        assert.equal(examStats.averageMarks, 65);
        assert.equal(examStats.passRate, 50);
        assertStatus(await apiRequest(baseUrl, "PUT", `/results/${resultOne._id}`, {
            marks: 90
        }), 422);
        assertStatus(await apiRequest(baseUrl, "DELETE", `/examinations/${examination._id}`), 422);

        for (const suffix of ["", "/profile", "/courses", "/performance", "/attendance", "/history"]) {
            assertStatus(await apiRequest(baseUrl, "GET", `/twin/${studentOne._id}${suffix}`), 200);
        }
        const overview = assertStatus(await apiRequest(baseUrl, "GET", "/analytics/overview"), 200);
        assert.equal(overview.data.averageGpa, null);
        assertStatus(await apiRequest(baseUrl, "GET", "/analytics/enrollments"), 200);
        assertStatus(await apiRequest(baseUrl, "GET", "/analytics/attendance"), 200);
        assertStatus(await apiRequest(baseUrl, "GET", "/analytics/examinations"), 200);
        assertStatus(await apiRequest(baseUrl, "GET", "/analytics/performance"), 200);
        assertStatus(await apiRequest(baseUrl, "GET", `/recommendations/${studentOne._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "POST", `/recommendations/${studentOne._id}/generate`), 200);
        const simulation = assertStatus(await apiRequest(baseUrl, "POST", "/simulator/calculate", {
            studentId: studentOne._id,
            semesterId: semester._id,
            scenarios: [{ courseId: course._id, scorePercent: 88 }]
        }), 200).data;
        assert.equal(simulation.simulated, true);
        assert.equal(simulation.persisted, false);

        assertStatus(await apiRequest(baseUrl, "PUT", `/enrollments/${enrollmentOne._id}`, {
            status: "Withdrawn"
        }), 200);
        assert.equal((await Course.findById(course._id)).enrolledStudents, 1);
        assertStatus(await apiRequest(baseUrl, "DELETE", `/enrollments/${enrollmentTwo._id}`), 200);
        assert.equal((await Course.findById(course._id)).enrolledStudents, 0);
        assertStatus(await apiRequest(baseUrl, "DELETE", `/attendance/sessions/${attendanceSession._id}`), 200);
        assert.equal(await AttendanceRecord.countDocuments({ session: attendanceSession._id }), 0);
        assertStatus(await apiRequest(baseUrl, "DELETE", `/enrollments/${enrollmentOne._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "DELETE", `/courses/${course._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "DELETE", `/semesters/${semester._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "DELETE", `/students/${studentOne._id}`), 200);
        assertStatus(await apiRequest(baseUrl, "DELETE", `/students/${studentTwo._id}`), 200);
    } finally {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        if (connected) {
            try {
                await mongoose.connection.dropDatabase();
            } catch {
                await Promise.all(
                    Object.values(mongoose.connection.collections)
                        .map((collection) => collection.deleteMany({}))
                );
            }
            await mongoose.disconnect();
        }
    }
});
