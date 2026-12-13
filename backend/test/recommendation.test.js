const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const AttendanceRecord = require("../models/attendanceRecord");
const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Student = require("../models/student");
const { generateRecommendations } = require("../services/recommendationService");
const recommendationRoutes = require("../routes/recommendationRoutes");

const original = {
    studentFindById: Student.findById,
    enrollmentFind: Enrollment.find,
    attendanceFind: AttendanceRecord.find,
    examFind: Examination.find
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

let studentId;
let student;
let server;
let baseUrl;
const request = async (method, path) => {
    const response = await fetch(`${baseUrl}${path}`, { method });
    return { status: response.status, body: await response.json() };
};

before(async () => {
    studentId = new mongoose.Types.ObjectId().toString();
    student = new Student({
        _id: studentId,
        name: "Recommendation Student",
        email: "recommendation@example.edu",
        studentId: "REC-001",
        department: "Computer Science",
        semester: 1
    });
    Student.findById = (id) => query(String(id) === String(studentId) ? student : null);
    Enrollment.find = () => query([]);
    AttendanceRecord.find = () => query([]);
    Examination.find = () => query([]);

    const app = express();
    app.use("/api/recommendations", recommendationRoutes);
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
    Examination.find = original.examFind;
});

const sampleTwin = (overrides = {}) => ({
    student,
    attendance: { attendanceRate: 60, totalSessions: 10 },
    examinations: {
        failedAssessmentCount: 0,
        publishedResults: [],
        incompleteAssessments: []
    },
    trend: { direction: "INSUFFICIENT_DATA", change: null, points: [] },
    risk: { level: "MEDIUM" },
    academic: { currentCgpa: null, gpaAvailable: false },
    ...overrides
});

test("Recommendation engine produces reasons/actions and honest evidence levels", () => {
    const lowAttendance = generateRecommendations(sampleTwin());
    assert.equal(lowAttendance.riskLevel, "MEDIUM");
    assert.equal(lowAttendance.recommendations[0].type, "ATTENDANCE");
    assert.ok(lowAttendance.recommendations[0].reason);
    assert.ok(lowAttendance.recommendations[0].suggestedAction);
    assert.equal(lowAttendance.gpaAvailable, false);

    const noData = generateRecommendations(sampleTwin({
        attendance: { attendanceRate: null, totalSessions: 0 },
        examinations: {
            failedAssessmentCount: 0,
            publishedResults: [],
            incompleteAssessments: []
        },
        risk: { level: "INSUFFICIENT_DATA" }
    }));
    assert.equal(noData.riskLevel, "INSUFFICIENT_DATA");
    assert.equal(noData.recommendations[0].type, "INSUFFICIENT_DATA");

    const failing = generateRecommendations(sampleTwin({
        examinations: {
            failedAssessmentCount: 2,
            publishedResults: [{ marks: 20 }, { marks: 30 }],
            incompleteAssessments: [{}]
        },
        trend: { direction: "DECLINING", change: -12, points: [{}, {}] },
        risk: { level: "HIGH" }
    }));
    assert.equal(failing.riskLevel, "HIGH");
    assert.ok(failing.recommendations.some((item) => item.type === "ASSESSMENT_SUPPORT"));
    assert.ok(failing.recommendations.some((item) => item.type === "INCOMPLETE_ASSESSMENT"));
    assert.ok(failing.recommendations.some((item) => item.type === "PERFORMANCE_TREND"));

    const lowRisk = generateRecommendations(sampleTwin({
        attendance: { attendanceRate: 90, totalSessions: 10 },
        risk: { level: "LOW" }
    }));
    assert.equal(lowRisk.recommendations[0].type, "MAINTAIN_PROGRESS");
});

test("Recommendation endpoints use the real twin service and validate student IDs", async () => {
    const response = await request("GET", `/api/recommendations/${studentId}`);
    assert.equal(response.status, 200);
    assert.equal(response.body.data.riskLevel, "INSUFFICIENT_DATA");
    assert.equal((await request("POST", `/api/recommendations/${studentId}/generate`)).status, 200);
    assert.equal((await request("GET", "/api/recommendations/not-an-id")).status, 400);
    assert.equal((await request("GET", `/api/recommendations/${new mongoose.Types.ObjectId()}`)).status, 404);
});
