const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const Course = require("../models/course");
const Student = require("../models/student");
const courseRoutes = require("../routes/courseRoutes");
const studentRoutes = require("../routes/studentRoutes");

const originalCourseMethods = {
    create: Course.create,
    exists: Course.exists,
    find: Course.find,
    findById: Course.findById,
    findByIdAndDelete: Course.findByIdAndDelete,
    save: Course.prototype.save
};
const originalStudentFind = Student.find;

let courses;
let server;
let baseUrl;

const request = async (method, path, body) => {
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body)
    });

    return {
        status: response.status,
        body: await response.json()
    };
};

before(async () => {
    courses = [];
    Course.exists = async ({ courseCode, _id }) => courses.some((course) => (
        course.courseCode === courseCode
        && (!_id || String(course._id) !== String(_id.$ne))
    ));
    Course.create = async (data) => {
        const course = new Course(data);
        await course.validate();
        courses.push(course);
        return course;
    };
    Course.find = async () => courses;
    Course.findById = async (id) => {
        const course = courses.find((item) => String(item._id) === String(id));
        return course ? new Course(course.toObject()) : null;
    };
    Course.findByIdAndDelete = async (id) => {
        const index = courses.findIndex((course) => String(course._id) === String(id));
        return index < 0 ? null : courses.splice(index, 1)[0];
    };
    Course.prototype.save = async function () {
        await this.validate();
        const index = courses.findIndex((course) => String(course._id) === String(this._id));
        if (index >= 0) {
            courses[index] = this;
        }
        return this;
    };
    Student.find = async () => [];

    const app = express();
    app.use(express.json());
    app.use("/api/courses", courseRoutes);
    app.use("/api/students", studentRoutes);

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

    Course.create = originalCourseMethods.create;
    Course.exists = originalCourseMethods.exists;
    Course.find = originalCourseMethods.find;
    Course.findById = originalCourseMethods.findById;
    Course.findByIdAndDelete = originalCourseMethods.findByIdAndDelete;
    Course.prototype.save = originalCourseMethods.save;
    Student.find = originalStudentFind;
});

test("Course model validates fields and applies defaults", async () => {
    const course = new Course({
        courseCode: "CS301",
        courseName: "Advanced Algorithms",
        department: "Computer Science",
        creditHours: 4,
        semester: 5,
        academicYear: "2026-2027"
    });

    assert.equal(course.enrolledStudents, 0);
    assert.equal(course.capacity, 60);
    assert.equal(course.status, "Active");
    assert.equal(course.courseCode, "CS301");

    await assert.rejects(
        new Course({
            courseCode: " ",
            courseName: "",
            department: "Computer Science",
            creditHours: -1,
            semester: 1.5,
            academicYear: "2026-2027",
            enrolledStudents: -1,
            capacity: 0,
            status: "Archived"
        }).validate(),
        (error) => error.name === "ValidationError"
    );

    await assert.rejects(
        new Course({
            courseCode: "CS302",
            courseName: "Data Structures",
            department: "Computer Science",
            creditHours: 3,
            semester: 2,
            academicYear: "2026-2027",
            enrolledStudents: 2,
            capacity: 1
        }).validate(),
        (error) => error.name === "ValidationError"
            && Boolean(error.errors.enrolledStudents)
    );

    assert.equal(Course.schema.path("courseCode").options.unique, true);
    assert.ok(Course.schema.indexes().some(([fields, options]) => (
        fields.courseCode === 1 && options.unique === true
    )));
});

test("Course API endpoints validate input and preserve the Student list API", async () => {
    const validCourse = {
        courseCode: "CS301",
        courseName: "Advanced Algorithms",
        department: "Computer Science",
        creditHours: 4,
        instructor: "Dr. Ahmad",
        semester: 5,
        academicYear: "2026-2027",
        enrolledStudents: 2
    };

    const created = await request("POST", "/api/courses", validCourse);
    assert.equal(created.status, 201);
    assert.equal(created.body.success, true);
    assert.equal(created.body.data.capacity, 60);
    assert.equal(created.body.data.status, "Active");
    const courseId = created.body.data._id;

    const second = await request("POST", "/api/courses", {
        ...validCourse,
        courseCode: "CS302"
    });
    assert.equal(second.status, 201);

    const duplicate = await request("POST", "/api/courses", validCourse);
    assert.equal(duplicate.status, 409);

    const missingFields = await request("POST", "/api/courses", {});
    assert.equal(missingFields.status, 400);

    const invalidCourses = [
        { courseCode: " ", courseName: "Empty code" },
        { courseCode: "CS303", courseName: " " },
        { courseCode: "CS304", creditHours: "invalid" },
        { courseCode: "CS305", semester: 1.5 },
        { courseCode: "CS306", capacity: 0 },
        { courseCode: "CS307", enrolledStudents: -1 },
        { courseCode: "CS308", enrolledStudents: 61 },
        { courseCode: "CS309", status: "Archived" }
    ];
    for (const invalidCourse of invalidCourses) {
        const response = await request("POST", "/api/courses", {
            ...validCourse,
            ...invalidCourse
        });
        assert.equal(response.status, 400, invalidCourse.courseCode);
    }

    const allCourses = await request("GET", "/api/courses");
    assert.equal(allCourses.status, 200);
    assert.equal(allCourses.body.count, 2);

    const found = await request("GET", `/api/courses/${courseId}`);
    assert.equal(found.status, 200);
    assert.equal(found.body.data.courseCode, "CS301");

    assert.equal((await request("GET", "/api/courses/not-an-id")).status, 400);
    assert.equal((await request("GET", `/api/courses/${"f".repeat(24)}`)).status, 404);

    const renamed = await request("PUT", `/api/courses/${courseId}`, {
        courseName: "Algorithms II"
    });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.data.courseName, "Algorithms II");

    const instructor = await request("PUT", `/api/courses/${courseId}`, {
        instructor: "Prof. Khan"
    });
    assert.equal(instructor.status, 200);
    assert.equal(instructor.body.data.instructor, "Prof. Khan");

    const capacity = await request("PUT", `/api/courses/${courseId}`, {
        capacity: 70
    });
    assert.equal(capacity.status, 200);
    assert.equal(capacity.body.data.capacity, 70);

    const belowEnrollment = await request("PUT", `/api/courses/${courseId}`, {
        capacity: 1
    });
    assert.equal(belowEnrollment.status, 400);
    const unchangedCapacity = await request("GET", `/api/courses/${courseId}`);
    assert.equal(unchangedCapacity.body.data.capacity, 70);

    const duplicateUpdate = await request("PUT", `/api/courses/${courseId}`, {
        courseCode: "CS302"
    });
    assert.equal(duplicateUpdate.status, 409);

    const invalidUpdate = await request("PUT", `/api/courses/${courseId}`, {
        enrolledStudents: -1
    });
    assert.equal(invalidUpdate.status, 400);
    assert.equal((await request("PUT", "/api/courses/not-an-id", {})).status, 400);

    const deleted = await request("DELETE", `/api/courses/${courseId}`);
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.success, true);
    assert.equal((await request("DELETE", "/api/courses/not-an-id")).status, 400);
    assert.equal((await request("DELETE", `/api/courses/${courseId}`)).status, 404);

    const studentList = await request("GET", "/api/students");
    assert.equal(studentList.status, 200);
    assert.deepEqual(studentList.body, {
        success: true,
        count: 0,
        data: []
    });
    assert.equal((await request("GET", "/api/students/not-an-id")).status, 400);
    assert.equal((await request("PUT", "/api/students/not-an-id", {})).status, 400);
    assert.equal((await request("DELETE", "/api/students/not-an-id")).status, 400);
});
