const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const mongoose = require("mongoose");
const Semester = require("../models/semester");
const semesterRoutes = require("../routes/semesterRoutes");

const originalMethods = {
    find: Semester.find,
    findOne: Semester.findOne,
    findById: Semester.findById,
    findByIdAndDelete: Semester.findByIdAndDelete,
    updateMany: Semester.updateMany,
    save: Semester.prototype.save,
    startSession: mongoose.startSession
};

let semesters;
let server;
let baseUrl;

const query = (value) => ({
    session() {
        return this;
    },
    sort() {
        return this;
    },
    then(resolve, reject) {
        return Promise.resolve(value).then(resolve, reject);
    }
});

const request = async (method, path, body) => {
    const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
};

before(async () => {
    semesters = [];
    mongoose.startSession = async () => ({
        withTransaction: async (callback) => callback(),
        endSession: async () => {}
    });
    Semester.find = () => query(semesters);
    Semester.findOne = async (filter) => semesters.find((item) => item.status === filter.status) || null;
    Semester.findById = (id) => query(
        semesters.find((item) => String(item._id) === String(id)) || null
    );
    Semester.findByIdAndDelete = async (id) => {
        const index = semesters.findIndex((item) => String(item._id) === String(id));
        return index < 0 ? null : semesters.splice(index, 1)[0];
    };
    Semester.updateMany = async (filter, update) => {
        semesters
            .filter((item) => item.status === filter.status && String(item._id) !== String(filter._id.$ne))
            .forEach((item) => Object.assign(item, update.$set));
    };
    Semester.prototype.save = async function () {
        await this.validate();
        const duplicate = semesters.some((item) => (
            item.name === this.name
            && item.academicYear === this.academicYear
            && String(item._id) !== String(this._id)
        ));
        if (duplicate) {
            const error = new Error("Duplicate semester.");
            error.code = 11000;
            error.keyPattern = { name: 1, academicYear: 1 };
            throw error;
        }
        const index = semesters.findIndex((item) => String(item._id) === String(this._id));
        if (index < 0) semesters.push(this);
        else semesters[index] = this;
        return this;
    };

    const app = express();
    app.use(express.json());
    app.use("/api/semesters", semesterRoutes);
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
    Semester.find = originalMethods.find;
    Semester.findOne = originalMethods.findOne;
    Semester.findById = originalMethods.findById;
    Semester.findByIdAndDelete = originalMethods.findByIdAndDelete;
    Semester.updateMany = originalMethods.updateMany;
    Semester.prototype.save = originalMethods.save;
    mongoose.startSession = originalMethods.startSession;
});

test("Semester model validates date order and enforces a single current index", async () => {
    const valid = {
        name: "Fall",
        academicYear: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2026-12-20",
        enrollmentStartDate: "2026-08-15",
        enrollmentEndDate: "2026-09-15"
    };
    await assert.rejects(
        new Semester({
            ...valid,
            enrollmentStartDate: "2026-09-20",
            enrollmentEndDate: "2026-09-15"
        }).validate(),
        (error) => error.name === "ValidationError"
    );
    assert.ok(Semester.schema.indexes().some(([fields, options]) => (
        fields.status === 1
        && options.unique === true
        && options.partialFilterExpression.status === "Current"
    )));
});

test("Semester API supports its six endpoints and rejects invalid or duplicate data", async () => {
    const fall = {
        name: "Fall",
        academicYear: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2026-12-20",
        enrollmentStartDate: "2026-08-15",
        enrollmentEndDate: "2026-09-15",
        status: "Current"
    };
    const created = await request("POST", "/api/semesters", fall);
    assert.equal(created.status, 201);
    const semesterId = created.body.data._id;

    assert.equal((await request("GET", "/api/semesters/current")).body.data.name, "Fall");
    assert.equal((await request("GET", "/api/semesters")).body.count, 1);
    assert.equal((await request("GET", `/api/semesters/${semesterId}`)).status, 200);
    assert.equal((await request("GET", "/api/semesters/invalid-id")).status, 400);
    assert.equal((await request("GET", `/api/semesters/${"f".repeat(24)}`)).status, 404);
    assert.equal((await request("POST", "/api/semesters", fall)).status, 409);
    assert.equal((await request("POST", "/api/semesters", {
        ...fall,
        name: "Spring",
        startDate: "2026-12-20",
        endDate: "2026-09-01"
    })).status, 400);
    assert.equal((await request("POST", "/api/semesters", { name: "Winter" })).status, 400);

    const spring = await request("POST", "/api/semesters", {
        ...fall,
        name: "Spring",
        startDate: "2027-01-10",
        endDate: "2027-05-20",
        enrollmentStartDate: "2027-01-01",
        enrollmentEndDate: "2027-01-20"
    });
    assert.equal(spring.status, 201);
    assert.equal((await request("GET", "/api/semesters/current")).body.data.name, "Spring");

    const updated = await request("PUT", `/api/semesters/${semesterId}`, { status: "Planned" });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.status, "Planned");
    assert.equal((await request("PUT", "/api/semesters/invalid-id", {})).status, 400);
    assert.equal((await request("DELETE", "/api/semesters/invalid-id")).status, 400);
    assert.equal((await request("DELETE", `/api/semesters/${semesterId}`)).status, 200);
    assert.equal((await request("DELETE", `/api/semesters/${semesterId}`)).status, 404);
});
