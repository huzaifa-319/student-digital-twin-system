const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const AttendanceRecord = require("../models/attendanceRecord");
const AttendanceSession = require("../models/attendanceSession");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Semester = require("../models/semester");
const Student = require("../models/student");
const attendanceRoutes = require("../routes/attendanceRoutes");

const original = {
    startSession: mongoose.startSession,
    sessionFind: AttendanceSession.find,
    sessionFindById: AttendanceSession.findById,
    sessionSave: AttendanceSession.prototype.save,
    sessionDeleteOne: AttendanceSession.prototype.deleteOne,
    recordFind: AttendanceRecord.find,
    recordFindById: AttendanceRecord.findById,
    recordSave: AttendanceRecord.prototype.save,
    recordExists: AttendanceRecord.exists,
    recordBulkWrite: AttendanceRecord.bulkWrite,
    recordDeleteMany: AttendanceRecord.deleteMany,
    courseFindById: Course.findById,
    semesterFindById: Semester.findById,
    studentFindById: Student.findById,
    enrollmentFind: Enrollment.find
};

const query = (value) => ({
    session() {
        return this;
    },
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

let data;
let ids;
let server;
let baseUrl;

const equalId = (left, right) => String(left) === String(right);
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
        course: new mongoose.Types.ObjectId().toString(),
        semester: new mongoose.Types.ObjectId().toString(),
        student: new mongoose.Types.ObjectId().toString(),
        secondStudent: new mongoose.Types.ObjectId().toString()
    };
    const course = new Course({
        _id: ids.course,
        courseCode: "ATT101",
        courseName: "Attendance Test",
        department: "Computer Science",
        creditHours: 3,
        semester: 1,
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
    const students = [{ _id: ids.student }, { _id: ids.secondStudent }];
    data = {
        courses: [course],
        semesters: [semester],
        students,
        sessions: [],
        enrollments: [
            { _id: new mongoose.Types.ObjectId(), student: ids.student, course: ids.course, semester: ids.semester, status: "Active" },
            { _id: new mongoose.Types.ObjectId(), student: ids.secondStudent, course: ids.course, semester: ids.semester, status: "Active" }
        ],
        records: []
    };

    mongoose.startSession = async () => ({
        withTransaction: async (callback) => callback(),
        endSession: async () => {}
    });
    AttendanceSession.find = (filter = {}) => query(data.sessions.filter((item) => {
        if (filter.course && !equalId(filter.course, item.course)) return false;
        if (filter.semester && !equalId(filter.semester, item.semester)) return false;
        if (filter._id && filter._id.$in
            && !filter._id.$in.some((id) => equalId(id, item._id))) return false;
        return true;
    }));
    AttendanceSession.findById = (id) => query(
        data.sessions.find((item) => equalId(item._id, id)) || null
    );
    AttendanceSession.prototype.save = async function () {
        await this.validate();
        const index = data.sessions.findIndex((item) => equalId(item._id, this._id));
        if (index < 0) data.sessions.push(this);
        else data.sessions[index] = this;
        return this;
    };
    AttendanceSession.prototype.deleteOne = async function () {
        data.sessions = data.sessions.filter((item) => !equalId(item._id, this._id));
    };
    AttendanceRecord.find = (filter = {}) => query(data.records.filter((item) => {
        if (filter.student && !equalId(filter.student, item.student)) return false;
        if (filter.session && filter.session.$in
            && !filter.session.$in.some((id) => equalId(id, item.session))) return false;
        if (filter.session && !filter.session.$in && !equalId(filter.session, item.session)) return false;
        return true;
    }));
    AttendanceRecord.findById = (id) => query(
        data.records.find((item) => equalId(item._id, id)) || null
    );
    AttendanceRecord.prototype.save = async function () {
        await this.validate();
        return this;
    };
    AttendanceRecord.exists = async (filter) => data.records.some(
        (item) => equalId(item.session, filter.session)
    );
    AttendanceRecord.bulkWrite = async (operations) => {
        let upsertedCount = 0;
        let matchedCount = 0;
        for (const { updateOne } of operations) {
            let record = data.records.find((item) => (
                equalId(item.session, updateOne.filter.session)
                && equalId(item.student, updateOne.filter.student)
            ));
            if (record) matchedCount += 1;
            else {
                record = new AttendanceRecord({
                    _id: new mongoose.Types.ObjectId(),
                    ...updateOne.filter
                });
                data.records.push(record);
                upsertedCount += 1;
            }
            Object.assign(record, updateOne.update.$set);
        }
        return { upsertedCount, matchedCount, modifiedCount: 0 };
    };
    AttendanceRecord.deleteMany = async (filter) => {
        data.records = data.records.filter((item) => !equalId(item.session, filter.session));
    };
    Course.findById = (id) => query(data.courses.find((item) => equalId(item._id, id)) || null);
    Semester.findById = (id) => query(data.semesters.find((item) => equalId(item._id, id)) || null);
    Student.findById = (id) => query(data.students.find((item) => equalId(item._id, id)) || null);
    Enrollment.find = (filter) => query(data.enrollments.filter((item) => (
        item.status === filter.status
        && equalId(item.course, filter.course)
        && equalId(item.semester, filter.semester)
        && filter.student.$in.some((id) => equalId(item.student, id))
    )));

    const app = express();
    app.use(express.json());
    app.use("/api/attendance", attendanceRoutes);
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
    mongoose.startSession = original.startSession;
    AttendanceSession.find = original.sessionFind;
    AttendanceSession.findById = original.sessionFindById;
    AttendanceSession.prototype.save = original.sessionSave;
    AttendanceSession.prototype.deleteOne = original.sessionDeleteOne;
    AttendanceRecord.find = original.recordFind;
    AttendanceRecord.findById = original.recordFindById;
    AttendanceRecord.prototype.save = original.recordSave;
    AttendanceRecord.exists = original.recordExists;
    AttendanceRecord.bulkWrite = original.recordBulkWrite;
    AttendanceRecord.deleteMany = original.recordDeleteMany;
    Course.findById = original.courseFindById;
    Semester.findById = original.semesterFindById;
    Student.findById = original.studentFindById;
    Enrollment.find = original.enrollmentFind;
});

test("Attendance schemas connect sessions, records, and enrollment with uniqueness constraints", () => {
    assert.equal(AttendanceSession.schema.path("course").options.ref, "Course");
    assert.equal(AttendanceSession.schema.path("semester").options.ref, "Semester");
    assert.equal(AttendanceRecord.schema.path("student").options.ref, "Student");
    assert.equal(AttendanceRecord.schema.path("enrollment").options.ref, "Enrollment");
    assert.ok(AttendanceRecord.schema.indexes().some(([fields, options]) => (
        fields.session === 1 && fields.student === 1 && options.unique
    )));
});

test("Attendance API creates sessions, marks and reports real attendance records", async () => {
    const body = {
        courseId: ids.course,
        semesterId: ids.semester,
        sessionDate: "2026-09-10",
        title: "Lecture 1"
    };
    const created = await request("POST", "/api/attendance/sessions", body);
    assert.equal(created.status, 201);
    const sessionId = created.body.data._id;

    assert.equal((await request("GET", "/api/attendance/sessions")).body.count, 1);
    assert.equal((await request("GET", `/api/attendance/sessions/${sessionId}`)).status, 200);
    assert.equal((await request("GET", "/api/attendance/sessions/invalid-id")).status, 400);
    assert.equal((await request("POST", "/api/attendance/sessions", {})).status, 400);
    assert.equal((await request("POST", "/api/attendance/sessions", {
        ...body,
        sessionDate: "2027-01-10"
    })).status, 400);

    const marked = await request("POST", `/api/attendance/sessions/${sessionId}/records`, [
        { studentId: ids.student, status: "PRESENT" },
        { studentId: ids.secondStudent, status: "ABSENT" }
    ]);
    assert.equal(marked.status, 200);
    assert.equal(marked.body.data.saved, 2);
    assert.equal((await request("POST", `/api/attendance/sessions/${sessionId}/records`, [
        { studentId: ids.student, status: "LATE" }
    ])).body.data.updated, 1);
    assert.equal((await request("POST", `/api/attendance/sessions/${sessionId}/records`, [
        { studentId: ids.student, status: "INVALID" }
    ])).status, 400);
    assert.equal((await request("POST", `/api/attendance/sessions/${sessionId}/records`, [
        { studentId: ids.student, status: "PRESENT" },
        { studentId: ids.student, status: "ABSENT" }
    ])).status, 400);
    assert.equal((await request("POST", `/api/attendance/sessions/${sessionId}/records`, [
        { studentId: new mongoose.Types.ObjectId().toString(), status: "PRESENT" }
    ])).status, 422);

    const recordId = data.records[0]._id;
    assert.equal((await request("PUT", `/api/attendance/records/${recordId}`, {
        status: "ABSENT",
        note: "Approved"
    })).status, 200);
    assert.equal((await request("PUT", `/api/attendance/records/${recordId}`, {
        status: "MISSING"
    })).status, 400);
    assert.equal((await request("GET", `/api/attendance/summary/${ids.student}`)).body.data[0].attendanceRate, 0);
    assert.equal((await request("GET", `/api/attendance/history/students/${ids.student}`)).body.count, 1);
    assert.equal((await request("GET", `/api/attendance/history/courses/${ids.course}`)).body.count, 2);
    assert.equal((await request("GET", "/api/attendance/records")).body.count, 2);
    assert.equal((await request("GET", "/api/attendance/reports")).body.count, 2);

    assert.equal((await request("PUT", `/api/attendance/sessions/${sessionId}`, {
        title: "Updated Lecture"
    })).status, 200);
    assert.equal((await request("DELETE", `/api/attendance/sessions/${sessionId}`)).status, 200);
    assert.equal(data.records.length, 0);
    assert.equal((await request("GET", `/api/attendance/sessions/${sessionId}`)).status, 404);
    assert.equal((await request("DELETE", "/api/attendance/sessions/invalid-id")).status, 400);
});
