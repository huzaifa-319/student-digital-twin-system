const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Semester = require("../models/semester");
const Student = require("../models/student");
const enrollmentRoutes = require("../routes/enrollmentRoutes");

const original = {
    startSession: mongoose.startSession,
    courseExists: Course.exists,
    courseFindById: Course.findById,
    courseFindOneAndUpdate: Course.findOneAndUpdate,
    studentFindById: Student.findById,
    semesterFindById: Semester.findById,
    enrollmentFind: Enrollment.find,
    enrollmentFindOne: Enrollment.findOne,
    enrollmentFindById: Enrollment.findById,
    enrollmentSave: Enrollment.prototype.save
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
    then(resolve, reject) {
        return Promise.resolve(value).then(resolve, reject);
    }
});

let students;
let courses;
let semesters;
let enrollments;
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
        student: new mongoose.Types.ObjectId().toString(),
        secondStudent: new mongoose.Types.ObjectId().toString(),
        course: new mongoose.Types.ObjectId().toString(),
        semester: new mongoose.Types.ObjectId().toString()
    };
    students = [{ _id: ids.student }, { _id: ids.secondStudent }];
    courses = [new Course({
        _id: ids.course,
        courseCode: "ENR101",
        courseName: "Enrollment Test",
        department: "Computer Science",
        creditHours: 3,
        semester: 1,
        academicYear: "2026-2027",
        capacity: 1
    })];
    semesters = [new Semester({
        _id: ids.semester,
        name: "Fall",
        academicYear: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2026-12-20",
        enrollmentStartDate: "2026-08-01",
        enrollmentEndDate: "2026-09-15"
    })];
    enrollments = [];

    mongoose.startSession = async () => ({
        withTransaction: async (callback) => callback(),
        endSession: async () => {}
    });
    Course.exists = async ({ _id }) => courses.some((item) => String(item._id) === String(_id));
    Course.findById = (id) => query(courses.find((item) => String(item._id) === String(id)) || null);
    Course.findOneAndUpdate = async (filter, update) => {
        const course = courses.find((item) => String(item._id) === String(filter._id));
        if (!course) return null;
        if (filter.$expr && (
            course.status !== "Active" || course.enrolledStudents >= course.capacity
        )) return null;
        if (filter.enrolledStudents && course.enrolledStudents <= filter.enrolledStudents.$gt) {
            return null;
        }
        course.enrolledStudents += update.$inc.enrolledStudents;
        return course;
    };
    Student.findById = (id) => query(students.find((item) => String(item._id) === String(id)) || null);
    Semester.findById = (id) => query(semesters.find((item) => String(item._id) === String(id)) || null);
    Enrollment.find = () => query(enrollments);
    Enrollment.findOne = (filter) => query(enrollments.find((item) => (
        String(item.student) === String(filter.student)
        && String(item.course) === String(filter.course)
        && String(item.semester) === String(filter.semester)
    )) || null);
    Enrollment.findById = (id) => query(
        enrollments.find((item) => String(item._id) === String(id)) || null
    );
    Enrollment.prototype.save = async function () {
        await this.validate();
        const duplicate = enrollments.some((item) => (
            String(item.student) === String(this.student)
            && String(item.course) === String(this.course)
            && String(item.semester) === String(this.semester)
            && String(item._id) !== String(this._id)
        ));
        if (duplicate) {
            const error = new Error("Duplicate enrollment.");
            error.code = 11000;
            throw error;
        }
        const index = enrollments.findIndex((item) => String(item._id) === String(this._id));
        if (index < 0) enrollments.push(this);
        else enrollments[index] = this;
        return this;
    };

    const app = express();
    app.use(express.json());
    app.use("/api/enrollments", enrollmentRoutes);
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
    Course.exists = original.courseExists;
    Course.findById = original.courseFindById;
    Course.findOneAndUpdate = original.courseFindOneAndUpdate;
    Student.findById = original.studentFindById;
    Semester.findById = original.semesterFindById;
    Enrollment.find = original.enrollmentFind;
    Enrollment.findOne = original.enrollmentFindOne;
    Enrollment.findById = original.enrollmentFindById;
    Enrollment.prototype.save = original.enrollmentSave;
});

test("Enrollment model references all entities and has a compound uniqueness index", () => {
    assert.equal(Enrollment.schema.path("student").options.ref, "Student");
    assert.equal(Enrollment.schema.path("course").options.ref, "Course");
    assert.equal(Enrollment.schema.path("semester").options.ref, "Semester");
    assert.ok(Enrollment.schema.indexes().some(([fields, options]) => (
        fields.student === 1 && fields.course === 1 && fields.semester === 1 && options.unique
    )));
});

test("Enrollment API validates, enforces capacity, updates counts, and serves all eight routes", async () => {
    const body = {
        studentId: ids.student,
        courseId: ids.course,
        semesterId: ids.semester,
        enrolledAt: "2026-08-20"
    };
    const created = await request("POST", "/api/enrollments", body);
    assert.equal(created.status, 201);
    const enrollmentId = created.body.data._id;
    assert.equal(courses[0].enrolledStudents, 1);
    assert.equal((await request("POST", "/api/enrollments", body)).status, 409);

    const full = await request("POST", "/api/enrollments", {
        ...body,
        studentId: ids.secondStudent
    });
    assert.equal(full.status, 409);
    assert.match(full.body.message, /capacity/i);
    assert.equal((await request("POST", "/api/enrollments", {})).status, 400);
    assert.equal((await request("POST", "/api/enrollments", {
        ...body,
        studentId: "bad-id"
    })).status, 400);
    assert.equal((await request("POST", "/api/enrollments", {
        ...body,
        enrolledAt: "2027-01-01",
        studentId: ids.secondStudent
    })).status, 400);
    assert.equal((await request("POST", "/api/enrollments", {
        ...body,
        studentId: new mongoose.Types.ObjectId().toString()
    })).status, 404);
    assert.equal((await request("POST", "/api/enrollments", {
        ...body,
        courseId: new mongoose.Types.ObjectId().toString()
    })).status, 404);
    assert.equal((await request("POST", "/api/enrollments", {
        ...body,
        semesterId: new mongoose.Types.ObjectId().toString()
    })).status, 404);

    courses[0].status = "Inactive";
    const inactiveCourse = await request("POST", "/api/enrollments", {
        ...body,
        studentId: ids.secondStudent
    });
    assert.equal(inactiveCourse.status, 409);
    assert.match(inactiveCourse.body.message, /inactive/i);
    courses[0].status = "Active";

    assert.equal((await request("GET", "/api/enrollments")).body.count, 1);
    assert.equal((await request("GET", `/api/enrollments/${enrollmentId}`)).status, 200);
    assert.equal((await request("GET", `/api/enrollments/student/${ids.student}`)).body.count, 1);
    assert.equal((await request("GET", `/api/enrollments/course/${ids.course}`)).body.count, 1);
    assert.equal((await request("GET", `/api/enrollments/semester/${ids.semester}`)).body.count, 1);
    assert.equal((await request("GET", "/api/enrollments/student/invalid-id")).status, 400);
    assert.equal((await request("GET", `/api/enrollments/${new mongoose.Types.ObjectId()}`)).status, 404);

    assert.equal((await request("PUT", `/api/enrollments/${enrollmentId}`, {
        status: "Withdrawn"
    })).status, 200);
    assert.equal(courses[0].enrolledStudents, 0);
    const reactivated = await request("POST", "/api/enrollments", body);
    assert.equal(reactivated.status, 201);
    assert.equal(reactivated.body.data._id, enrollmentId);
    assert.equal(courses[0].enrolledStudents, 1);
    assert.equal((await request("PUT", `/api/enrollments/${enrollmentId}`, {
        status: "Unknown"
    })).status, 400);
    assert.equal((await request("DELETE", `/api/enrollments/${enrollmentId}`)).status, 200);
    assert.equal(courses[0].enrolledStudents, 0);
    assert.equal((await request("DELETE", `/api/enrollments/${enrollmentId}`)).status, 200);
    assert.equal((await request("DELETE", "/api/enrollments/invalid-id")).status, 400);
});

test("Unexpected enrollment errors are logged only on the server", async () => {
    const originalFindOne = Enrollment.findOne;
    const originalConsoleError = console.error;
    const previousNodeEnv = process.env.NODE_ENV;
    const originalError = new Error("database diagnostic detail");
    const loggedErrors = [];
    process.env.NODE_ENV = "development";
    Enrollment.findOne = () => {
        throw originalError;
    };
    console.error = (...args) => loggedErrors.push(args);

    try {
        const response = await request("POST", "/api/enrollments", {
            studentId: ids.secondStudent,
            courseId: ids.course,
            semesterId: ids.semester,
            enrolledAt: "2026-08-20"
        });
        assert.equal(response.status, 500);
        assert.deepEqual(response.body, {
            success: false,
            message: "Unable to create enrollment."
        });
        assert.equal(loggedErrors.length, 1);
        assert.equal(loggedErrors[0][1], originalError);
    } finally {
        Enrollment.findOne = originalFindOne;
        console.error = originalConsoleError;
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
    }
});
