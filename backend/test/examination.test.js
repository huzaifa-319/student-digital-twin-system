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
const examinationRoutes = require("../routes/examinationRoutes");
const resultRoutes = require("../routes/examinationResultRoutes");

const original = {
    startSession: mongoose.startSession,
    courseFindById: Course.findById,
    semesterFindById: Semester.findById,
    studentFind: Student.find,
    studentFindById: Student.findById,
    enrollmentFind: Enrollment.find,
    examFind: Examination.find,
    examFindById: Examination.findById,
    examSave: Examination.prototype.save,
    examDeleteOne: Examination.prototype.deleteOne,
    resultFind: ExaminationResult.find,
    resultFindById: ExaminationResult.findById,
    resultFindOne: ExaminationResult.findOne,
    resultExists: ExaminationResult.exists,
    resultInsertMany: ExaminationResult.insertMany,
    resultSave: ExaminationResult.prototype.save,
    resultPopulate: ExaminationResult.prototype.populate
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
        course: new mongoose.Types.ObjectId().toString(),
        semester: new mongoose.Types.ObjectId().toString(),
        student: new mongoose.Types.ObjectId().toString(),
        secondStudent: new mongoose.Types.ObjectId().toString()
    };
    data = {
        courses: [new Course({
            _id: ids.course,
            courseCode: "EXM101",
            courseName: "Examination Test",
            department: "Computer Science",
            creditHours: 3,
            semester: 1,
            academicYear: "2026-2027"
        })],
        semesters: [new Semester({
            _id: ids.semester,
            name: "Fall",
            academicYear: "2026-2027",
            startDate: "2026-09-01",
            endDate: "2026-12-20",
            enrollmentStartDate: "2026-08-01",
            enrollmentEndDate: "2026-09-15"
        })],
        students: [{ _id: ids.student }, { _id: ids.secondStudent }],
        enrollments: [
            { _id: new mongoose.Types.ObjectId(), student: ids.student, course: ids.course, semester: ids.semester, status: "Active" },
            { _id: new mongoose.Types.ObjectId(), student: ids.secondStudent, course: ids.course, semester: ids.semester, status: "Completed" }
        ],
        exams: [],
        results: []
    };

    mongoose.startSession = async () => ({
        withTransaction: async (callback) => callback(),
        endSession: async () => {}
    });
    Course.findById = (id) => query(data.courses.find((item) => same(item._id, id)) || null);
    Semester.findById = (id) => query(data.semesters.find((item) => same(item._id, id)) || null);
    Student.find = (filter) => query(data.students.filter((item) => (
        filter._id.$in.some((id) => same(id, item._id))
    )));
    Student.findById = (id) => query(data.students.find((item) => same(item._id, id)) || null);
    Enrollment.find = (filter) => query(data.enrollments.filter((item) => (
        filter.status.$in.includes(item.status)
        && same(item.course, filter.course)
        && same(item.semester, filter.semester)
        && filter.student.$in.some((id) => same(id, item.student))
    )));
    Examination.find = (filter = {}) => query(data.exams.filter((item) => {
        if (filter.published !== undefined && item.published !== filter.published) return false;
        if (filter.course && !same(item.course, filter.course)) return false;
        if (filter.semester && !same(item.semester, filter.semester)) return false;
        if (filter._id && filter._id.$in && !filter._id.$in.some((id) => same(id, item._id))) return false;
        return true;
    }));
    Examination.findById = (id) => query(data.exams.find((item) => same(item._id, id)) || null);
    Examination.prototype.save = async function () {
        await this.validate();
        const duplicate = data.exams.some((item) => (
            same(item.course, this.course)
            && same(item.semester, this.semester)
            && same(item.examDate, this.examDate)
            && item.title === this.title
            && !same(item._id, this._id)
        ));
        if (duplicate) {
            const error = new Error("Duplicate examination.");
            error.code = 11000;
            throw error;
        }
        const index = data.exams.findIndex((item) => same(item._id, this._id));
        if (index < 0) data.exams.push(this);
        else data.exams[index] = this;
        return this;
    };
    Examination.prototype.deleteOne = async function () {
        data.exams = data.exams.filter((item) => !same(item._id, this._id));
    };
    ExaminationResult.find = (filter = {}) => query(data.results.filter((item) => {
        if (filter.examination && filter.examination.$in
            && !filter.examination.$in.some((id) => same(id, item.examination))) return false;
        if (filter.examination && !filter.examination.$in
            && !same(filter.examination, item.examination)) return false;
        if (filter.student && !same(filter.student, item.student)) return false;
        return true;
    }));
    ExaminationResult.findById = (id) => query(data.results.find((item) => same(item._id, id)) || null);
    ExaminationResult.findOne = (filter) => query(data.results.find((item) => (
        same(item.examination, filter.examination)
        && filter.student.$in.some((id) => same(item.student, id))
    )) || null);
    ExaminationResult.exists = async (filter) => data.results.some(
        (item) => same(item.examination, filter.examination)
    );
    ExaminationResult.insertMany = async (results) => {
        for (const result of results) {
            await result.validate();
            data.results.push(result);
        }
        return results;
    };
    ExaminationResult.prototype.save = async function () {
        await this.validate();
        return this;
    };
    ExaminationResult.prototype.populate = async function () {
        return this;
    };

    const app = express();
    app.use(express.json());
    app.use("/api/examinations", examinationRoutes);
    app.use("/api/results", resultRoutes);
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
    Course.findById = original.courseFindById;
    Semester.findById = original.semesterFindById;
    Student.find = original.studentFind;
    Student.findById = original.studentFindById;
    Enrollment.find = original.enrollmentFind;
    Examination.find = original.examFind;
    Examination.findById = original.examFindById;
    Examination.prototype.save = original.examSave;
    Examination.prototype.deleteOne = original.examDeleteOne;
    ExaminationResult.find = original.resultFind;
    ExaminationResult.findById = original.resultFindById;
    ExaminationResult.findOne = original.resultFindOne;
    ExaminationResult.exists = original.resultExists;
    ExaminationResult.insertMany = original.resultInsertMany;
    ExaminationResult.prototype.save = original.resultSave;
    ExaminationResult.prototype.populate = original.resultPopulate;
});

test("Examination and result schemas define references, score limits, and unique results", async () => {
    assert.equal(Examination.schema.path("course").options.ref, "Course");
    assert.equal(Examination.schema.path("semester").options.ref, "Semester");
    assert.equal(ExaminationResult.schema.path("enrollment").options.ref, "Enrollment");
    assert.ok(ExaminationResult.schema.indexes().some(([fields, options]) => (
        fields.examination === 1 && fields.student === 1 && options.unique
    )));
    await assert.rejects(new Examination({
        course: ids.course,
        semester: ids.semester,
        title: "Bad",
        examDate: "2026-10-01",
        maxMarks: 10,
        passingMarks: 11
    }).validate(), (error) => error.name === "ValidationError");
});

test("Examination APIs validate results, publish them, and hide unpublished scores", async () => {
    const body = {
        courseId: ids.course,
        semesterId: ids.semester,
        title: "Midterm",
        examDate: "2026-10-01",
        maxMarks: 100,
        passingMarks: 50
    };
    const created = await request("POST", "/api/examinations", body);
    assert.equal(created.status, 201);
    const examId = created.body.data._id;
    assert.equal((await request("GET", "/api/examinations")).body.count, 1);
    assert.equal((await request("GET", `/api/examinations/${examId}`)).status, 200);
    assert.equal((await request("GET", "/api/examinations/not-an-id")).status, 400);
    assert.equal((await request("POST", "/api/examinations", {})).status, 400);
    assert.equal((await request("POST", "/api/examinations", body)).status, 409);

    const edited = await request("PUT", `/api/examinations/${examId}`, { title: "Midterm Exam" });
    assert.equal(edited.status, 200);
    assert.equal((await request("POST", "/api/results", {
        examId,
        studentId: ids.student,
        marks: 80,
        grade: "A-"
    })).status, 201);
    const resultId = data.results[0]._id;
    assert.equal((await request("POST", "/api/results", {
        examId,
        studentId: ids.student,
        marks: 90
    })).status, 409);
    const bulk = await request("POST", "/api/results/bulk", {
        examId,
        results: [
            { studentId: ids.secondStudent, marks: 45, grade: "F" }
        ]
    });
    assert.equal(bulk.status, 201);
    assert.equal((await request("POST", "/api/results/bulk", {
        examId,
        results: [
            { studentId: new mongoose.Types.ObjectId().toString(), marks: 20 }
        ]
    })).status, 404);
    assert.equal((await request("POST", "/api/results/bulk", {
        examId,
        results: [{ studentId: ids.student, marks: 101 }]
    })).status, 422);
    assert.equal((await request("POST", "/api/results/bulk", {
        examId,
        results: [
            { studentId: ids.student, marks: 20 },
            { studentId: ids.student, marks: 30 }
        ]
    })).status, 400);

    assert.equal((await request("GET", `/api/results/examination/${examId}`)).status, 404);
    assert.equal((await request("GET", `/api/results/${resultId}`)).status, 404);
    assert.equal((await request("GET", `/api/results/student/${ids.student}`)).body.count, 0);
    assert.equal((await request("PUT", `/api/results/${resultId}`, { marks: 85 })).status, 200);
    assert.equal((await request("GET", `/api/examinations/${examId}/statistics`)).status, 404);

    assert.equal((await request("PUT", `/api/examinations/${examId}/publish`, {})).status, 200);
    assert.equal((await request("GET", `/api/results/examination/${examId}`)).body.count, 2);
    assert.equal((await request("GET", `/api/results/student/${ids.student}`)).body.count, 1);
    assert.equal((await request("GET", `/api/results/${resultId}`)).status, 200);
    const stats = await request("GET", `/api/examinations/${examId}/statistics`);
    assert.equal(stats.body.data.averageMarks, 65);
    assert.equal(stats.body.data.highestMarks, 85);
    assert.equal(stats.body.data.lowestMarks, 45);
    assert.equal(stats.body.data.passRate, 50);
    assert.deepEqual(stats.body.data.gradeDistribution, [
        { grade: "A-", count: 1 },
        { grade: "F", count: 1 }
    ]);
    assert.equal((await request("PUT", `/api/results/${resultId}`, { marks: 90 })).status, 422);
    assert.equal((await request("PUT", `/api/examinations/${examId}`, { title: "Final" })).status, 422);
    assert.equal((await request("DELETE", `/api/examinations/${examId}`)).status, 422);

    const emptyExam = await request("POST", "/api/examinations", {
        ...body,
        title: "Quiz",
        examDate: "2026-11-01"
    });
    assert.equal(emptyExam.status, 201);
    assert.equal((await request("DELETE", `/api/examinations/${emptyExam.body.data._id}`)).status, 200);
    assert.equal((await request("DELETE", "/api/examinations/invalid-id")).status, 400);
    assert.equal((await request("PUT", "/api/results/invalid-id", { marks: -1 })).status, 400);
});
