const mongoose = require("mongoose");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Semester = require("../models/semester");
const Student = require("../models/student");

const examFields = [
  "courseId",
  "semesterId",
  "title",
  "examDate",
  "maxMarks",
  "passingMarks",
  "assessmentCategory",
  "weightPercentage",
];
const resultFields = ["examId", "studentId", "marks", "grade"];

const withTransaction = async (callback) => {
  const transaction = await mongoose.startSession();
  try {
    return await transaction.withTransaction(() => callback(transaction));
  } finally {
    await transaction.endSession();
  }
};

const sendError = (res, error, operation) => {
  console.error(`[examinations] ${operation} error:`, error);

  if (error && error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "An examination or result with these values already exists.",
    });
  }
};

const validateId = (id, label, res) => {
  if (mongoose.isObjectIdOrHexString(id)) return true;
  res.status(400).json({ success: false, message: `Invalid ${label} ID.` });
  return false;
};

const readObject = (body, allowed, res, label) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    res.status(400).json({
      success: false,
      message: `${label} must be provided as a JSON object.`,
    });
    return null;
  }
  const unsupported = Object.keys(body).filter(
    (field) => !allowed.includes(field),
  );
  if (unsupported.length) {
    res.status(400).json({
      success: false,
      message: `Unsupported ${label.toLowerCase()} field(s): ${unsupported.join(", ")}.`,
    });
    return null;
  }
  return body;
};

const readExamData = (body, res, partial = false) => {
  const data = readObject(body, examFields, res, "Examination data");
  if (!data) return null;
  for (const field of ["courseId", "semesterId"]) {
    if (
      data[field] !== undefined &&
      !validateId(data[field], field.replace("Id", ""), res)
    ) {
      return null;
    }
  }
  for (const field of [
    "title",
    "courseId",
    "semesterId",
    "examDate",
    "maxMarks",
    "passingMarks",
  ]) {
    if (!partial && (data[field] === undefined || data[field] === "")) {
      res
        .status(400)
        .json({ success: false, message: `${field} is required.` });
      return null;
    }
  }
  if (
    data.examDate !== undefined &&
    (typeof data.examDate !== "string" ||
      Number.isNaN(Date.parse(data.examDate)))
  ) {
    res
      .status(400)
      .json({ success: false, message: "examDate must be a valid date." });
    return null;
  }
  for (const field of ["maxMarks", "passingMarks"]) {
    if (
      data[field] !== undefined &&
      (typeof data[field] !== "number" || !Number.isFinite(data[field]))
    ) {
      res
        .status(400)
        .json({ success: false, message: `${field} must be a number.` });
      return null;
    }
  }
  if (
    data.maxMarks !== undefined &&
    data.passingMarks !== undefined &&
    data.passingMarks > data.maxMarks
  ) {
    res.status(400).json({
      success: false,
      message: "Passing marks cannot exceed maximum marks.",
    });
    return null;
  }
  return data;
  if (
    data.maxMarks !== undefined &&
    data.passingMarks !== undefined &&
    data.passingMarks > data.maxMarks
  ) {
    res.status(400).json({
      success: false,
      message: "Passing marks cannot exceed maximum marks.",
    });
    return null;
  }

  // Validate assessment category
  if (
    data.assessmentCategory !== undefined &&
    ![
      "Assignment",
      "Quiz",
      "Midterm",
      "Final",
      "Project",
      "Lab",
      "Other",
    ].includes(data.assessmentCategory)
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid assessment category.",
    });
    return null;
  }

  // Validate assessment weight
  if (
    data.weightPercentage !== undefined &&
    (typeof data.weightPercentage !== "number" ||
      !Number.isFinite(data.weightPercentage) ||
      data.weightPercentage < 0 ||
      data.weightPercentage > 100)
  ) {
    res.status(400).json({
      success: false,
      message: "Weight percentage must be a number between 0 and 100.",
    });
    return null;
  }

  return data;
};

const createExamination = async (req, res) => {
  const data = readExamData(req.body, res);
  if (!data) return;
  try {
    const examination = await withTransaction(async (transaction) => {
      const course = await Course.findById(data.courseId).session(transaction);

      const semester = await Semester.findById(data.semesterId).session(
        transaction,
      );
      if (!course) {
        const error = new Error("Course not found.");
        error.statusCode = 404;
        throw error;
      }
      if (!semester) {
        const error = new Error("Semester not found.");
        error.statusCode = 404;
        throw error;
      }
      const existingExaminations = await Examination.find({
        course: data.courseId,
        semester: data.semesterId,
      }).session(transaction);

      const existingWeight = existingExaminations.reduce(
        (total, exam) => total + (exam.weightPercentage ?? 0),
        0,
      );

      const newWeight = data.weightPercentage ?? 0;

      if (existingWeight + newWeight > 100) {
        const error = new Error(
          `Total assessment weight cannot exceed 100%. ` +
            `Already assigned: ${existingWeight}%. ` +
            `Available: ${100 - existingWeight}%.`,
        );
        error.statusCode = 400;
        throw error;
      }
      const examDate = new Date(data.examDate);
      if (examDate < semester.startDate || examDate > semester.endDate) {
        const error = new Error(
          "Examination date must fall within the semester dates.",
        );
        error.name = "ValidationError";
        throw error;
      }
      const created = new Examination({
        course: data.courseId,
        semester: data.semesterId,
        title: data.title,
        examDate,
        maxMarks: data.maxMarks,
        passingMarks: data.passingMarks,
        assessmentCategory: data.assessmentCategory,
        weightPercentage: data.weightPercentage,
      });
      await created.save({ session: transaction });
      return created;
    });
    return res.status(201).json({
      success: true,
      message: "Examination created successfully.",
      data: examination,
    });
  } catch (error) {
    if (error.statusCode === 404 || error.statusCode === 400) {
      return res
        .status(error.statusCode)
        .json({ success: false, message: error.message });
    }

    return sendError(res, error, "create");
  }
};

const getExaminations = async (req, res) => {
  try {
    const filter = {};
    for (const [param, field, label] of [
      ["courseId", "course", "course"],
      ["semesterId", "semester", "semester"],
    ]) {
      if (req.query[param]) {
        if (!validateId(req.query[param], label, res)) return;
        filter[field] = req.query[param];
      }
    }
    if (req.query.published !== undefined) {
      if (!["true", "false"].includes(req.query.published)) {
        return res.status(400).json({
          success: false,
          message: "published must be true or false.",
        });
      }
      filter.published = req.query.published === "true";
    }
    const examinations = await Examination.find(filter)
      .populate("course semester")
      .sort({ examDate: -1 });
    return res.status(200).json({
      success: true,
      count: examinations.length,
      data: examinations,
    });
  } catch (error) {
    return sendError(res, error, "load");
  }
};

const getExaminationById = async (req, res) => {
  if (!validateId(req.params.id, "examination", res)) return;
  try {
    const examination = await Examination.findById(req.params.id).populate(
      "course semester",
    );
    if (!examination) {
      return res
        .status(404)
        .json({ success: false, message: "Examination not found." });
    }
    return res.status(200).json({ success: true, data: examination });
  } catch (error) {
    return sendError(res, error, "load");
  }
};

const updateExamination = async (req, res) => {
  if (!validateId(req.params.id, "examination", res)) return;
  const data = readExamData(req.body, res, true);
  if (!data) return;
  try {
    const examination = await Examination.findById(req.params.id);
    if (!examination) {
      return res
        .status(404)
        .json({ success: false, message: "Examination not found." });
    }
    if (examination.published) {
      return res.status(422).json({
        success: false,
        message: "Published examinations cannot be modified.",
      });
    }
    const hasResults = await ExaminationResult.exists({
      examination: examination._id,
    });
    const protectedFields = [
      "courseId",
      "semesterId",
      "examDate",
      "maxMarks",
      "passingMarks",
    ];
    if (
      hasResults &&
      protectedFields.some((field) => data[field] !== undefined)
    ) {
      return res.status(422).json({
        success: false,
        message:
          "Examination rules cannot change after results have been entered.",
      });
    }
    const courseId = data.courseId || examination.course;
    const semesterId = data.semesterId || examination.semester;
    const existingExaminations = await Examination.find({
      course: courseId,
      semester: semesterId,
      _id: { $ne: examination._id },
    });

    const existingWeight = existingExaminations.reduce(
      (total, exam) => total + (exam.weightPercentage ?? 0),
      0,
    );

    const newWeight =
      data.weightPercentage !== undefined
        ? data.weightPercentage
        : (examination.weightPercentage ?? 0);

    if (existingWeight + newWeight > 100) {
      return res.status(400).json({
        success: false,
        message:
          `Total assessment weight cannot exceed 100%. ` +
          `Already assigned: ${existingWeight}%. ` +
          `Available: ${100 - existingWeight}%.`,
      });
    }
    const [course, semester] = await Promise.all([
      Course.findById(courseId),
      Semester.findById(semesterId),
    ]);
    if (!course || !semester) {
      return res.status(404).json({
        success: false,
        message: !course ? "Course not found." : "Semester not found.",
      });
    }
    const examDate = data.examDate
      ? new Date(data.examDate)
      : examination.examDate;
    if (examDate < semester.startDate || examDate > semester.endDate) {
      return res.status(400).json({
        success: false,
        message: "Examination date must fall within the semester dates.",
      });
    }
    examination.course = courseId;
    examination.semester = semesterId;
    if (data.title !== undefined) examination.title = data.title;
    examination.examDate = examDate;
    if (data.maxMarks !== undefined) examination.maxMarks = data.maxMarks;
    if (data.passingMarks !== undefined)
      examination.passingMarks = data.passingMarks;
    if (data.maxMarks !== undefined) examination.maxMarks = data.maxMarks;
    if (data.passingMarks !== undefined)
      examination.passingMarks = data.passingMarks;

    if (data.assessmentCategory !== undefined) {
      examination.assessmentCategory = data.assessmentCategory;
    }

    if (data.weightPercentage !== undefined) {
      examination.weightPercentage = data.weightPercentage;
    }
    await examination.save();
    return res.status(200).json({
      success: true,
      message: "Examination updated successfully.",
      data: examination,
    });
  } catch (error) {
    return sendError(res, error, "update");
  }
};

const deleteExamination = async (req, res) => {
  if (!validateId(req.params.id, "examination", res)) return;
  try {
    const examination = await Examination.findById(req.params.id);
    if (!examination) {
      return res
        .status(404)
        .json({ success: false, message: "Examination not found." });
    }
    if (await ExaminationResult.exists({ examination: examination._id })) {
      return res.status(422).json({
        success: false,
        message: "An examination with results cannot be deleted.",
      });
    }
    await examination.deleteOne();
    return res.status(200).json({
      success: true,
      message: "Examination deleted successfully.",
      data: examination,
    });
  } catch (error) {
    return sendError(res, error, "delete");
  }
};

const publishExamination = async (req, res) => {
  if (!validateId(req.params.id, "examination", res)) return;
  try {
    const examination = await Examination.findById(req.params.id);
    if (!examination) {
      return res
        .status(404)
        .json({ success: false, message: "Examination not found." });
    }
    if (!examination.published) {
      examination.published = true;
      examination.publishedAt = new Date();
      await examination.save();
    }
    return res.status(200).json({
      success: true,
      message: "Examination results published successfully.",
      data: examination,
    });
  } catch (error) {
    return sendError(res, error, "publish");
  }
};

const readResultData = (body, res) => {
  const data = readObject(body, resultFields, res, "Result data");
  if (!data) return null;
  if (
    !validateId(data.examId, "examination", res) ||
    !validateId(data.studentId, "student", res)
  )
    return null;
  if (typeof data.marks !== "number" || !Number.isFinite(data.marks)) {
    res
      .status(400)
      .json({ success: false, message: "marks must be a number." });
    return null;
  }
  if (
    data.grade !== undefined &&
    (typeof data.grade !== "string" ||
      !data.grade.trim() ||
      data.grade.length > 10)
  ) {
    res.status(400).json({
      success: false,
      message: "grade must be a non-empty string of at most 10 characters.",
    });
    return null;
  }
  return data;
};

const persistResults = async (examId, entries, transaction) => {
  const examination = await Examination.findById(examId).session(transaction);
  if (!examination) {
    const error = new Error("Examination not found.");
    error.statusCode = 404;
    throw error;
  }
  if (examination.published) {
    const error = new Error("Results cannot be changed after publication.");
    error.statusCode = 422;
    throw error;
  }
  const studentIds = entries.map((entry) => entry.studentId);
  const students = await Student.find({ _id: { $in: studentIds } }).session(
    transaction,
  );
  const knownStudentIds = new Set(
    students.map((student) => String(student._id)),
  );
  const missingStudents = studentIds.filter(
    (id) => !knownStudentIds.has(String(id)),
  );
  if (missingStudents.length) {
    const error = new Error(
      `Student not found: ${missingStudents.join(", ")}.`,
    );
    error.statusCode = 404;
    throw error;
  }
  for (const entry of entries) {
    if (entry.marks < 0 || entry.marks > examination.maxMarks) {
      const error = new Error(
        `Marks must be between 0 and ${examination.maxMarks}.`,
      );
      error.statusCode = 422;
      throw error;
    }
  }
  const enrollments = await Enrollment.find({
    student: { $in: studentIds },
    course: examination.course,
    semester: examination.semester,
    status: { $in: ["Active", "Completed"] },
  }).session(transaction);
  const enrollmentByStudent = new Map(
    enrollments.map((enrollment) => [String(enrollment.student), enrollment]),
  );
  const notEnrolled = studentIds.filter(
    (id) => !enrollmentByStudent.has(String(id)),
  );
  if (notEnrolled.length) {
    const error = new Error(
      `Students must be enrolled in the examination course: ${notEnrolled.join(", ")}.`,
    );
    error.statusCode = 422;
    throw error;
  }
  const duplicate = await ExaminationResult.findOne({
    examination: examination._id,
    student: { $in: studentIds },
  }).session(transaction);
  if (duplicate) {
    const error = new Error(
      "A result already exists for one or more students.",
    );
    error.code = 11000;
    throw error;
  }
  const results = entries.map(
    (entry) =>
      new ExaminationResult({
        examination: examination._id,
        student: entry.studentId,
        enrollment: enrollmentByStudent.get(String(entry.studentId))._id,
        marks: entry.marks,
        ...(entry.grade === undefined ? {} : { grade: entry.grade.trim() }),
      }),
  );
  await ExaminationResult.insertMany(results, {
    session: transaction,
    ordered: true,
  });
  return results;
};

const createResult = async (req, res) => {
  const data = readResultData(req.body, res);
  if (!data) return;
  try {
    const results = await withTransaction((transaction) =>
      persistResults(data.examId, [data], transaction),
    );
    return res.status(201).json({
      success: true,
      message: "Examination result created successfully.",
      data: results[0],
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({ success: false, message: error.message });
    }
    if (error.statusCode === 422) {
      return res.status(422).json({ success: false, message: error.message });
    }
    return sendError(res, error, "create");
  }
};

const createBulkResults = async (req, res) => {
  const body = req.body;
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some((field) => !["examId", "results"].includes(field)) ||
    !validateId(body.examId, "examination", res) ||
    !Array.isArray(body.results) ||
    !body.results.length
  ) {
    if (!res.headersSent) {
      res.status(400).json({
        success: false,
        message:
          "Bulk results require an examId and a non-empty results array.",
      });
    }
    return;
  }
  const entries = [];
  for (const entry of body.results) {
    const data = readResultData({ ...entry, examId: body.examId }, res);
    if (!data) return;
    entries.push(data);
  }
  const ids = entries.map((entry) => entry.studentId);
  if (new Set(ids.map(String)).size !== ids.length) {
    return res.status(400).json({
      success: false,
      message: "Only one result per student can be submitted at a time.",
    });
  }
  try {
    const results = await withTransaction((transaction) =>
      persistResults(body.examId, entries, transaction),
    );
    return res.status(201).json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({ success: false, message: error.message });
    }
    if (error.statusCode === 422) {
      return res.status(422).json({ success: false, message: error.message });
    }
    return sendError(res, error, "create");
  }
};

const updateResult = async (req, res) => {
  if (!validateId(req.params.id, "result", res)) return;
  const data = readObject(req.body, ["marks", "grade"], res, "Result data");
  if (
    !data ||
    !Object.keys(data).length ||
    (data.marks !== undefined &&
      (typeof data.marks !== "number" || !Number.isFinite(data.marks))) ||
    (data.grade !== undefined &&
      (typeof data.grade !== "string" ||
        !data.grade.trim() ||
        data.grade.length > 10))
  ) {
    if (!res.headersSent) {
      res
        .status(400)
        .json({ success: false, message: "Provide valid marks and/or grade." });
    }
    return;
  }
  try {
    const result = await withTransaction(async (transaction) => {
      const record = await ExaminationResult.findById(req.params.id).session(
        transaction,
      );
      if (!record) return null;
      const examination = await Examination.findById(
        record.examination,
      ).session(transaction);
      if (examination.published) {
        const error = new Error("Published results cannot be changed.");
        error.statusCode = 422;
        throw error;
      }
      if (data.marks !== undefined) {
        if (data.marks < 0 || data.marks > examination.maxMarks) {
          const error = new Error(
            `Marks must be between 0 and ${examination.maxMarks}.`,
          );
          error.statusCode = 422;
          throw error;
        }
        record.marks = data.marks;
      }
      if (data.grade !== undefined) record.grade = data.grade.trim();
      await record.save({ session: transaction });
      return record;
    });
    if (!result) {
      return res
        .status(404)
        .json({ success: false, message: "Examination result not found." });
    }
    return res.status(200).json({
      success: true,
      message: "Examination result updated successfully.",
      data: result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res
        .status(error.statusCode)
        .json({ success: false, message: error.message });
    }
    return sendError(res, error, "update");
  }
};

const getPublishedResults = async (req, res, filter, label) => {
  try {
    if (label === "examination") {
      const examination = await Examination.findById(filter.examination);
      if (!examination) {
        return res
          .status(404)
          .json({ success: false, message: "Examination not found." });
      }
      if (!examination.published) {
        return res
          .status(404)
          .json({ success: false, message: "Published results not found." });
      }
    } else {
      const student = await Student.findById(filter.student);
      if (!student) {
        return res
          .status(404)
          .json({ success: false, message: "Student not found." });
      }
      const publishedExams = await Examination.find({ published: true }).select(
        "_id",
      );
      filter.examination = { $in: publishedExams.map((item) => item._id) };
    }
    const results = await ExaminationResult.find(filter)
      .populate("student enrollment examination")
      .sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    return sendError(res, error, "load");
  }
};

const getResultsForExamination = (req, res) => {
  if (!validateId(req.params.examId, "examination", res)) return;
  return getPublishedResults(
    req,
    res,
    { examination: req.params.examId },
    "examination",
  );
};
const getResultsForStudent = (req, res) => {
  if (!validateId(req.params.studentId, "student", res)) return;
  return getPublishedResults(
    req,
    res,
    { student: req.params.studentId },
    "student",
  );
};

const getResultById = async (req, res) => {
  if (!validateId(req.params.id, "result", res)) return;
  try {
    const result = await ExaminationResult.findById(req.params.id);
    if (!result) {
      return res
        .status(404)
        .json({ success: false, message: "Examination result not found." });
    }
    const examination = await Examination.findById(result.examination);
    if (!examination || !examination.published) {
      return res
        .status(404)
        .json({ success: false, message: "Published result not found." });
    }
    await result.populate("student enrollment examination");
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return sendError(res, error, "load");
  }
};

const getExaminationStatistics = async (req, res) => {
  if (!validateId(req.params.id, "examination", res)) return;
  try {
    const examination = await Examination.findById(req.params.id);
    if (!examination) {
      return res
        .status(404)
        .json({ success: false, message: "Examination not found." });
    }
    if (!examination.published) {
      return res
        .status(404)
        .json({ success: false, message: "Published results not found." });
    }
    const results = await ExaminationResult.find({
      examination: examination._id,
    });
    if (!results.length) {
      return res.status(200).json({
        success: true,
        data: {
          count: 0,
          averageMarks: null,
          highestMarks: null,
          lowestMarks: null,
          passRate: null,
          failRate: null,
          gradeDistribution: [],
          gradeDistributionAvailable: false,
        },
      });
    }
    const total = results.length;
    const passed = results.filter(
      (result) => result.marks >= examination.passingMarks,
    ).length;
    const grades = new Map();
    results.forEach((result) => {
      if (result.grade)
        grades.set(result.grade, (grades.get(result.grade) || 0) + 1);
    });
    const marks = results.map((result) => result.marks);
    return res.status(200).json({
      success: true,
      data: {
        count: total,
        averageMarks:
          Math.round(
            (marks.reduce((sum, mark) => sum + mark, 0) / total) * 100,
          ) / 100,
        highestMarks: Math.max(...marks),
        lowestMarks: Math.min(...marks),
        passRate: Math.round((passed / total) * 10000) / 100,
        failRate: Math.round(((total - passed) / total) * 10000) / 100,
        gradeDistribution: [...grades].map(([grade, count]) => ({
          grade,
          count,
        })),
        gradeDistributionAvailable: grades.size > 0,
      },
    });
  } catch (error) {
    return sendError(res, error, "calculate");
  }
};

module.exports = {
  createExamination,
  getExaminations,
  getExaminationById,
  updateExamination,
  deleteExamination,
  publishExamination,
  createResult,
  createBulkResults,
  updateResult,
  getResultsForExamination,
  getResultsForStudent,
  getResultById,
  getExaminationStatistics,
};
