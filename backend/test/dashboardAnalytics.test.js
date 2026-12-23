const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const { signToken } = require("../middleware/auth");
const AttendanceRecord = require("../models/attendanceRecord");
const AttendanceSession = require("../models/attendanceSession");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Recommendation = require("../models/recommendation");
const Student = require("../models/student");
const User = require("../models/user");
const analyticsRoutes = require("../routes/analyticsRoutes");

const original = {
    studentFind: Student.find,
    attendanceAggregate: AttendanceRecord.aggregate,
    examinationResultAggregate: ExaminationResult.aggregate,
    examinationFind: Examination.find,
    enrollmentFind: Enrollment.find,
    attendanceSessionFind: AttendanceSession.find,
    courseFind: Course.find,
    recommendationFind: Recommendation.find,
    userFind: User.find,
    userFindById: User.findById
};

const query = (value) => ({
    select() { return this; },
    lean() { return Promise.resolve(value); },
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
});

let server;
let baseUrl;
let token;
let ids;

const request = async (path, authorization) => {
    const response = await fetch(`${baseUrl}${path}`, {
        headers: authorization ? { Authorization: `Bearer ${authorization}` } : {}
    });
    return { status: response.status, body: await response.json() };
};

before(async () => {
    ids = Array.from({ length: 4 }, () => new mongoose.Types.ObjectId());
    const admin = {
        _id: new mongoose.Types.ObjectId(),
        role: "ADMIN",
        status: "ACTIVE"
    };
    token = signToken(admin);

    Student.find = () => query(ids.map((_id) => ({ _id })));
    AttendanceRecord.aggregate = async () => [
        { _id: ids[0], totalSessions: 4, present: 3, absent: 1, late: 0 },
        { _id: ids[1], totalSessions: 4, present: 1, absent: 3, late: 0 },
        { _id: ids[2], totalSessions: 1, present: 1, absent: 0, late: 0 }
    ];
    ExaminationResult.aggregate = async () => [
        { _id: ids[1], resultCount: 2, failedAssessments: 2 },
        { _id: ids[2], resultCount: 1, failedAssessments: 1 }
    ];
    User.findById = async () => admin;
    Examination.find = () => query([]);
    Enrollment.find = () => query([]);
    AttendanceSession.find = () => query([]);
    Course.find = () => query([]);
    Recommendation.find = () => query([]);
    User.find = () => query([]);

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
    Student.find = original.studentFind;
    AttendanceRecord.aggregate = original.attendanceAggregate;
    ExaminationResult.aggregate = original.examinationResultAggregate;
    Examination.find = original.examinationFind;
    Enrollment.find = original.enrollmentFind;
    AttendanceSession.find = original.attendanceSessionFind;
    Course.find = original.courseFind;
    Recommendation.find = original.recommendationFind;
    User.find = original.userFind;
    User.findById = original.userFindById;
});

test("risk distribution uses recorded student evidence and reports insufficient data", async () => {
    assert.equal((await request("/api/analytics/risk-distribution")).status, 401);
    const response = await request("/api/analytics/risk-distribution", token);
    assert.equal(response.status, 200);
    assert.deepEqual(
        {
            low: response.body.data.low,
            medium: response.body.data.medium,
            high: response.body.data.high,
            insufficientData: response.body.data.insufficientData,
            totalStudents: response.body.data.totalStudents
        },
        { low: 1, medium: 1, high: 1, insufficientData: 1, totalStudents: 4 }
    );
    assert.equal(
        response.body.data.low
            + response.body.data.medium
            + response.body.data.high
            + response.body.data.insufficientData,
        response.body.data.totalStudents
    );
    assert.match(response.body.data.attendancePolicy, /EXCUSED/);
});

test("recent activity returns an empty list when there are no recorded events", async () => {
    assert.equal((await request("/api/analytics/activity")).status, 401);
    const response = await request("/api/analytics/activity", token);
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, []);
});

test("recent activity exposes real published-result timestamps and course details", async () => {
    const publishedAt = new Date("2026-10-12T10:30:00.000Z");
    Examination.find = () => query([{
        title: "Midterm",
        publishedAt,
        course: { courseCode: "ANL101", courseName: "Analytics Course" }
    }]);

    const response = await request("/api/analytics/activity", token);
    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data[0], {
        type: "examination",
        title: "Examination results published",
        detail: "ANL101 · Analytics Course · Midterm",
        timestamp: publishedAt.toISOString()
    });

    Examination.find = () => query([]);
});
