const mongoose = require("mongoose");
const AttendanceRecord = require("../models/attendanceRecord");
const AttendanceSession = require("../models/attendanceSession");
const Course = require("../models/course");
const Enrollment = require("../models/enrollment");
const Examination = require("../models/examination");
const ExaminationResult = require("../models/examinationResult");
const Recommendation = require("../models/recommendation");
const Semester = require("../models/semester");
const Student = require("../models/student");
const User = require("../models/user");
const { buildStudentTwin } = require("../services/studentTwinService");

const parsePagination = (query, res) => {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    res.status(400).json({
      success: false,
      message:
        "page must be a positive integer and limit must be between 1 and 100.",
    });
    return null;
  }
  return { page, limit };
};

const validateFilters = (query, res) => {
  if (
    query.summaryOnly !== undefined &&
    !["true", "false"].includes(query.summaryOnly)
  ) {
    res
      .status(400)
      .json({ success: false, message: "summaryOnly must be true or false." });
    return false;
  }
  for (const [field, label] of [
    ["courseId", "course"],
    ["semesterId", "semester"],
    ["studentId", "student"],
  ]) {
    if (query[field] && !mongoose.isObjectIdOrHexString(query[field])) {
      res.status(400).json({ success: false, message: `Invalid ${label} ID.` });
      return false;
    }
  }
  if (
    query.department !== undefined &&
    (typeof query.department !== "string" || !query.department.trim())
  ) {
    res.status(400).json({
      success: false,
      message: "department must be a non-empty string.",
    });
    return false;
  }
  for (const field of ["from", "to"]) {
    if (query[field] && Number.isNaN(Date.parse(query[field]))) {
      res
        .status(400)
        .json({ success: false, message: `${field} must be a valid date.` });
      return false;
    }
  }
  return true;
};

const paginate = (items, { page, limit }) => ({
  data: items.slice((page - 1) * limit, page * limit),
  meta: {
    page,
    limit,
    total: items.length,
    totalPages: Math.ceil(items.length / limit),
  },
});

const getDepartmentDistribution = async (department) => {
  const pipeline = [];
  if (department) pipeline.push({ $match: { department } });
  pipeline.push(
    { $group: { _id: "$department", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  );
  return Student.aggregate(pipeline);
};

const getEnrollmentDistributions = async ({
  courseId,
  semesterId,
  department,
}) => {
  const courseMatches = [];
  if (courseId)
    courseMatches.push({
      $match: { _id: new mongoose.Types.ObjectId(courseId) },
    });
  if (department)
    courseMatches.push({ $match: { "course.department": department } });
  const coursePipeline = [
    {
      $match: {
        status: "Active",
        ...(semesterId
          ? { semester: new mongoose.Types.ObjectId(semesterId) }
          : {}),
      },
    },
    { $group: { _id: "$course", count: { $sum: 1 } } },
    {
      $lookup: {
        from: "courses",
        localField: "_id",
        foreignField: "_id",
        as: "course",
      },
    },
    { $unwind: "$course" },
    ...courseMatches,
    {
      $project: {
        _id: 0,
        courseId: "$course._id",
        courseCode: "$course.courseCode",
        courseName: "$course.courseName",
        department: "$course.department",
        count: 1,
      },
    },
    { $sort: { count: -1, courseCode: 1 } },
  ];
  const semesterPipeline = [
    {
      $match: {
        status: "Active",
        ...(courseId ? { course: new mongoose.Types.ObjectId(courseId) } : {}),
      },
    },
    ...(department
      ? [
          {
            $lookup: {
              from: "courses",
              localField: "course",
              foreignField: "_id",
              as: "course",
            },
          },
          { $unwind: "$course" },
          { $match: { "course.department": department } },
        ]
      : []),
    { $group: { _id: "$semester", count: { $sum: 1 } } },
    {
      $lookup: {
        from: "semesters",
        localField: "_id",
        foreignField: "_id",
        as: "semester",
      },
    },
    { $unwind: "$semester" },
    ...(semesterId
      ? [
          {
            $match: { "semester._id": new mongoose.Types.ObjectId(semesterId) },
          },
        ]
      : []),
    { $sort: { "semester.startDate": -1 } },
    {
      $project: {
        _id: 0,
        semesterId: "$semester._id",
        name: "$semester.name",
        academicYear: "$semester.academicYear",
        count: 1,
      },
    },
  ];
  const departmentPipeline = [
    {
      $match: {
        status: "Active",
        ...(courseId ? { course: new mongoose.Types.ObjectId(courseId) } : {}),
        ...(semesterId
          ? { semester: new mongoose.Types.ObjectId(semesterId) }
          : {}),
      },
    },
    {
      $lookup: {
        from: "courses",
        localField: "course",
        foreignField: "_id",
        as: "course",
      },
    },
    { $unwind: "$course" },
    ...(department ? [{ $match: { "course.department": department } }] : []),
    { $group: { _id: "$course.department", count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
  ];
  const [courseDistribution, semesterDistribution, departmentDistribution] =
    await Promise.all([
      Enrollment.aggregate(coursePipeline),
      Enrollment.aggregate(semesterPipeline),
      Enrollment.aggregate(departmentPipeline),
    ]);
  return { courseDistribution, semesterDistribution, departmentDistribution };
};

const resolveAttendanceSessions = async (query) => {
  const filter = {};
  if (query.courseId) filter.course = query.courseId;
  if (query.department) {
    const courses = await Course.find({ department: query.department }).select(
      "_id",
    );
    const departmentCourseIds = courses.map((course) => course._id);
    filter.course = query.courseId
      ? {
          $in: departmentCourseIds.filter(
            (id) => String(id) === query.courseId,
          ),
        }
      : { $in: departmentCourseIds };
  }
  if (query.semesterId) filter.semester = query.semesterId;
  if (query.from || query.to) {
    filter.sessionDate = {};
    if (query.from) filter.sessionDate.$gte = new Date(query.from);
    if (query.to) filter.sessionDate.$lte = new Date(query.to);
  }
  return AttendanceSession.find(filter).select("_id sessionDate");
};

const countAttendance = (records) => {
  const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
  records.forEach((record) => {
    if (Object.prototype.hasOwnProperty.call(counts, record.status))
      counts[record.status] += 1;
  });
  const total = counts.PRESENT + counts.ABSENT + counts.LATE;
  return {
    counts,
    totalRecords: records.length,
    averageAttendance: total
      ? Math.round(((counts.PRESENT + counts.LATE) / total) * 10000) / 100
      : null,
  };
};
const calculateAverageStudentGpa = async (
  studentFilter = {},
  academicFilter = {},
) => {
  const students = await Student.find(studentFilter).select("_id").lean();
  const twinResults = await Promise.allSettled(
    students.map((student) => buildStudentTwin(student._id)),
  );

  const validGpas = twinResults
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value)
    .filter(Boolean)
    .map((twin) => {
      const { courseId, semesterId } = academicFilter;
      if (!courseId && !semesterId) {
        return twin.academic?.gpaAvailable
          ? twin.academic.currentCgpa
          : null;
      }
      const courses = (twin.academic?.coursePerformance || []).filter(
        (course) =>
          (!courseId || String(course.course?._id || course.course) === String(courseId)) &&
          (!semesterId || String(course.semester?._id || course.semester) === String(semesterId)) &&
          course.status === "COMPLETED" &&
          Number(course.creditHours) > 0 &&
          Number.isFinite(course.gradePoints),
      );
      const creditHours = courses.reduce(
        (sum, course) => sum + Number(course.creditHours),
        0,
      );
      if (!creditHours) return null;
      const points = courses.reduce(
        (sum, course) => sum + Number(course.gradePoints) * Number(course.creditHours),
        0,
      );
      return Math.round((points / creditHours) * 100) / 100;
    })
    .filter((gpa) => Number.isFinite(gpa));

  if (!validGpas.length) {
    return {
      averageGpa: null,
      gpaUnavailableReason:
        "No students currently have completed courses with valid published assessment results.",
    };
  }

  return {
    averageGpa:
      Math.round(
        (validGpas.reduce((sum, gpa) => sum + gpa, 0) / validGpas.length) * 100,
      ) / 100,
    gpaUnavailableReason: null,
  };
};
const getOverview = async (req, res) => {
  const pagination = parsePagination(req.query, res);
  if (!pagination || !validateFilters(req.query, res)) return;
  try {
    const studentFilter = req.query.department
      ? { department: req.query.department }
      : {};
    const courseFilter = {
      status: "Active",
      ...(req.query.department ? { department: req.query.department } : {}),
    };
    const departmentCourses = req.query.department
      ? await Course.find({ department: req.query.department }).select("_id")
      : null;
    const enrollmentFilter = {
      ...(req.query.courseId ? { course: req.query.courseId } : {}),
      ...(departmentCourses
        ? {
            course: req.query.courseId
              ? {
                  $in: departmentCourses
                    .map((course) => course._id)
                    .filter((id) => String(id) === req.query.courseId),
                }
              : { $in: departmentCourses.map((course) => course._id) },
          }
        : {}),
      ...(req.query.semesterId ? { semester: req.query.semesterId } : {}),
    };
    const activeEnrollmentFilter = { ...enrollmentFilter, status: "Active" };
    const [
      totalStudents,
      activeCourses,
      totalEnrollments,
      activeEnrollments,
      attendanceSessions,
      departments,
      distributions,
      gpaSummary,
    ] = await Promise.all([
      Student.countDocuments(studentFilter),
      Course.countDocuments(courseFilter),
      Enrollment.countDocuments(enrollmentFilter),
      Enrollment.countDocuments(activeEnrollmentFilter),
      resolveAttendanceSessions(req.query),
      getDepartmentDistribution(),
      getEnrollmentDistributions(req.query),
      calculateAverageStudentGpa(
        {
          ...(req.query.department ? { department: req.query.department } : {}),
          ...(req.query.studentId ? { _id: req.query.studentId } : {}),
        },
        { courseId: req.query.courseId, semesterId: req.query.semesterId },
      ),
    ]);
    const attendanceRecords = attendanceSessions.length
      ? await AttendanceRecord.find({
          session: { $in: attendanceSessions.map((item) => item._id) },
          ...(req.query.studentId ? { student: req.query.studentId } : {}),
        }).select("status")
      : [];
    const attendance = countAttendance(attendanceRecords);
    return res.status(200).json({
      success: true,
      data: {
        totalStudents,
        activeCourses,
        totalEnrollments,
        activeEnrollments,
        averageAttendance: attendance.averageAttendance,
        averageGpa: gpaSummary.averageGpa,
        gpaUnavailableReason: gpaSummary.gpaUnavailableReason,
        departmentDistribution: paginate(departments, pagination),
        departmentEnrollmentDistribution: paginate(
          distributions.departmentDistribution,
          {
            page: 1,
            limit: Math.max(distributions.departmentDistribution.length, 1),
          },
        ),
        courseEnrollmentDistribution: paginate(
          distributions.courseDistribution,
          pagination,
        ),
        semesterEnrollmentDistribution: paginate(
          distributions.semesterDistribution,
          pagination,
        ),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to calculate analytics overview.",
    });
  }
};

const getRiskDistribution = async (req, res) => {
  try {
    const [students, attendance, results] = await Promise.all([
      Student.find().select("_id").lean(),
      AttendanceRecord.aggregate([
        {
          $group: {
            _id: "$student",
            totalSessions: { $sum: 1 },
            present: {
              $sum: { $cond: [{ $eq: ["$status", "PRESENT"] }, 1, 0] },
            },
            absent: { $sum: { $cond: [{ $eq: ["$status", "ABSENT"] }, 1, 0] } },
            late: { $sum: { $cond: [{ $eq: ["$status", "LATE"] }, 1, 0] } },
          },
        },
      ]),
      ExaminationResult.aggregate([
        {
          $lookup: {
            from: "examinations",
            localField: "examination",
            foreignField: "_id",
            as: "examination",
          },
        },
        { $unwind: "$examination" },
        { $match: { "examination.published": true } },
        {
          $group: {
            _id: "$student",
            resultCount: { $sum: 1 },
            failedAssessments: {
              $sum: {
                $cond: [{ $lt: ["$marks", "$examination.passingMarks"] }, 1, 0],
              },
            },
          },
        },
      ]),
    ]);
    const studentIds = new Set(students.map((student) => String(student._id)));
    const attendanceByStudent = new Map(
      attendance.map((item) => [String(item._id), item]),
    );
    const resultsByStudent = new Map(
      results.map((item) => [String(item._id), item]),
    );
    const counts = { low: 0, medium: 0, high: 0, insufficientData: 0 };

    for (const studentId of studentIds) {
      const attendanceData = attendanceByStudent.get(studentId);
      const resultData = resultsByStudent.get(studentId);
      const attendanceRecords = attendanceData
        ? attendanceData.totalSessions
        : 0;
      const assessmentCount = resultData ? resultData.resultCount : 0;
      const failedAssessments = resultData ? resultData.failedAssessments : 0;
      const hasEvidence = attendanceRecords > 0 || assessmentCount > 0;

      if (!hasEvidence) {
        counts.insufficientData += 1;
        continue;
      }

      const attendedSessions = attendanceData
        ? attendanceData.present + attendanceData.late
        : 0;
      const denominator = attendanceData
        ? attendanceData.present + attendanceData.absent + attendanceData.late
        : 0;
      const attendanceRate = denominator
        ? (attendedSessions / denominator) * 100
        : null;
      if (
        (attendanceRate !== null && attendanceRate < 60) ||
        failedAssessments >= 2
      ) {
        counts.high += 1;
      } else if (
        (attendanceRate !== null && attendanceRate < 75) ||
        failedAssessments > 0
      ) {
        counts.medium += 1;
      } else {
        counts.low += 1;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        ...counts,
        totalStudents: studentIds.size,
        studentsWithData: counts.low + counts.medium + counts.high,
        dataAvailable: counts.low + counts.medium + counts.high > 0,
        attendancePolicy:
          "EXCUSED sessions are excluded from the attendance-rate denominator.",
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to calculate student risk distribution.",
    });
  }
};

const getRecentActivity = async (req, res) => {
  try {
    const [
      examinations,
      enrollments,
      attendanceSessions,
      courses,
      recommendations,
      users,
    ] = await Promise.all([
      Examination.find({ published: true, publishedAt: { $ne: null } })
        .select("course title publishedAt")
        .populate("course", "courseCode courseName")
        .sort({ publishedAt: -1 })
        .limit(10),
      Enrollment.find()
        .select("course semester status enrolledAt createdAt updatedAt")
        .populate("course", "courseCode courseName")
        .populate("semester", "name academicYear")
        .sort({ updatedAt: -1 })
        .limit(10),
      AttendanceSession.find()
        .select("course title createdAt updatedAt")
        .populate("course", "courseCode courseName")
        .sort({ updatedAt: -1 })
        .limit(10),
      Course.find()
        .select("courseCode courseName createdAt updatedAt")
        .sort({ updatedAt: -1 })
        .limit(10),
      Recommendation.find({ "history.0": { $exists: true } })
        .select("history")
        .sort({ updatedAt: -1 })
        .limit(10),
      User.find()
        .select("role createdAt updatedAt")
        .sort({ updatedAt: -1 })
        .limit(10),
    ]);
    const activities = [];
    const addActivity = (type, title, detail, timestamp) => {
      if (timestamp && !Number.isNaN(new Date(timestamp).getTime())) {
        activities.push({
          type,
          title,
          detail,
          timestamp: new Date(timestamp).toISOString(),
        });
      }
    };
    const courseLabel = (course) =>
      course
        ? [course.courseCode, course.courseName].filter(Boolean).join(" · ")
        : "Course unavailable";

    for (const examination of examinations) {
      addActivity(
        "examination",
        "Examination results published",
        `${courseLabel(examination.course)} · ${examination.title}`,
        examination.publishedAt,
      );
    }
    for (const enrollment of enrollments) {
      const changed =
        enrollment.updatedAt &&
        enrollment.createdAt &&
        new Date(enrollment.updatedAt) > new Date(enrollment.createdAt);
      const semester = enrollment.semester
        ? `${enrollment.semester.name} ${enrollment.semester.academicYear || ""}`.trim()
        : "";
      const enrollmentTitle = changed
        ? "Enrollment record updated"
        : enrollment.status === "Completed"
          ? "Enrollment marked completed"
          : enrollment.status === "Withdrawn"
            ? "Enrollment withdrawn"
            : "Student enrolled";
      addActivity(
        "enrollment",
        enrollmentTitle,
        [courseLabel(enrollment.course), semester].filter(Boolean).join(" · "),
        changed
          ? enrollment.updatedAt
          : enrollment.enrolledAt || enrollment.createdAt,
      );
    }
    for (const session of attendanceSessions) {
      const changed =
        session.updatedAt &&
        session.createdAt &&
        new Date(session.updatedAt) > new Date(session.createdAt);
      addActivity(
        "attendance",
        changed ? "Attendance session updated" : "Attendance session created",
        `${courseLabel(session.course)} · ${session.title}`,
        changed ? session.updatedAt : session.createdAt,
      );
    }
    for (const course of courses) {
      const changed =
        course.updatedAt &&
        course.createdAt &&
        new Date(course.updatedAt) > new Date(course.createdAt);
      addActivity(
        "course",
        changed ? "Course updated" : "Course created",
        `${course.courseCode} · ${course.courseName}`,
        changed ? course.updatedAt : course.createdAt,
      );
    }
    for (const recommendation of recommendations) {
      const history = recommendation.history || [];
      const change = history[history.length - 1];
      if (change) {
        addActivity(
          "recommendation",
          "Recommendation status changed",
          `Status: ${String(change.status).replace("_", " ").toLowerCase()}`,
          change.changedAt,
        );
      }
    }
    for (const user of users) {
      const changed =
        user.updatedAt &&
        user.createdAt &&
        new Date(user.updatedAt) > new Date(user.createdAt);
      addActivity(
        "user",
        changed ? "User account updated" : "User account created",
        `${String(user.role || "User")
          .replace("_", " ")
          .toLowerCase()} account`,
        changed ? user.updatedAt : user.createdAt,
      );
    }
    activities.sort(
      (left, right) => new Date(right.timestamp) - new Date(left.timestamp),
    );
    return res.status(200).json({
      success: true,
      data: activities.slice(0, 12),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to load recent activity.",
    });
  }
};

const getEnrollmentAnalytics = async (req, res) => {
  const pagination = parsePagination(req.query, res);
  if (!pagination || !validateFilters(req.query, res)) return;
  try {
    const distributions = await getEnrollmentDistributions(req.query);
    return res.status(200).json({
      success: true,
      data: {
        courseDistribution: paginate(
          distributions.courseDistribution,
          pagination,
        ),
        semesterDistribution: paginate(
          distributions.semesterDistribution,
          pagination,
        ),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to calculate enrollment analytics.",
    });
  }
};

const getAttendanceAnalytics = async (req, res) => {
  const pagination = parsePagination(req.query, res);
  if (!pagination || !validateFilters(req.query, res)) return;
  try {
    const sessions = await resolveAttendanceSessions(req.query);
    const sessionIds = sessions.map((item) => item._id);
    const filter = {
      session: sessionIds.length ? { $in: sessionIds } : { $in: [] },
      ...(req.query.studentId ? { student: req.query.studentId } : {}),
    };
    const [records, allRecords] = await Promise.all([
      AttendanceRecord.find(filter)
        .populate("student enrollment session")
        .sort({ createdAt: -1 })
        .skip((pagination.page - 1) * pagination.limit)
        .limit(pagination.limit),
      AttendanceRecord.find(filter).select("status session"),
    ]);
    const overall = countAttendance(allRecords);
    const perSession = new Map();
    for (const record of allRecords) {
      const key = String(
        record.session && record.session._id
          ? record.session._id
          : record.session,
      );
      if (!perSession.has(key)) perSession.set(key, []);
      perSession.get(key).push(record);
    }
    const trends = [...perSession]
      .map(([sessionId, sessionRecords]) => {
        const session = sessions.find((item) => String(item._id) === sessionId);
        return {
          sessionId,
          date: session ? session.sessionDate : null,
          averageAttendance: countAttendance(sessionRecords).averageAttendance,
          totalRecords: sessionRecords.length,
        };
      })
      .sort((left, right) => new Date(left.date) - new Date(right.date));
    const total = await AttendanceRecord.countDocuments(filter);
    return res.status(200).json({
      success: true,
      data: {
        averageAttendance: overall.averageAttendance,
        counts: overall.counts,
        trends: paginate(trends, pagination),
        records: {
          data: records,
          meta: {
            page: pagination.page,
            limit: pagination.limit,
            total,
            totalPages: Math.ceil(total / pagination.limit),
          },
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to calculate attendance analytics.",
    });
  }
};

const getExaminationAnalytics = async (req, res) => {
  const pagination = parsePagination(req.query, res);
  if (!pagination || !validateFilters(req.query, res)) return;
  try {
    const filter = { published: true };
    if (req.query.courseId) filter.course = req.query.courseId;
    if (req.query.semesterId) filter.semester = req.query.semesterId;
    if (req.query.department) {
      const courses = await Course.find({
        department: req.query.department,
      }).select("_id");
      const courseIds = courses.map((item) => item._id);
      if (
        req.query.courseId &&
        !courseIds.some((id) => String(id) === req.query.courseId)
      ) {
        return res
          .status(200)
          .json({ success: true, data: paginate([], pagination) });
      }
      filter.course = { $in: courseIds };
    }
    const examinations = await Examination.find(filter)
      .populate("course semester")
      .sort({ examDate: -1 });
    const ids = examinations.map((item) => item._id);
    const grouped = ids.length
      ? await ExaminationResult.aggregate([
          { $match: { examination: { $in: ids } } },
          {
            $lookup: {
              from: "examinations",
              localField: "examination",
              foreignField: "_id",
              as: "exam",
            },
          },
          { $unwind: "$exam" },
          {
            $group: {
              _id: "$examination",
              count: { $sum: 1 },
              averageMarks: { $avg: "$marks" },
              highestMarks: { $max: "$marks" },
              lowestMarks: { $min: "$marks" },
              passCount: {
                $sum: {
                  $cond: [{ $gte: ["$marks", "$exam.passingMarks"] }, 1, 0],
                },
              },
            },
          },
        ])
      : [];
    const byExam = new Map(grouped.map((item) => [String(item._id), item]));
    const performance = examinations.map((exam) => {
      const stats = byExam.get(String(exam._id));
      const count = stats ? stats.count : 0;
      const passed = stats ? stats.passCount : 0;
      return {
        examination: exam,
        resultCount: count,
        averageMarks: stats ? Math.round(stats.averageMarks * 100) / 100 : null,
        highestMarks: stats ? stats.highestMarks : null,
        lowestMarks: stats ? stats.lowestMarks : null,
        passRate: count ? Math.round((passed / count) * 10000) / 100 : null,
        failRate: count
          ? Math.round(((count - passed) / count) * 10000) / 100
          : null,
      };
    });
    return res.status(200).json({
      success: true,
      data: paginate(performance, pagination),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to calculate examination analytics.",
    });
  }
};

const getAcademicPerformanceAnalytics = async (req, res) => {
  const pagination = parsePagination(req.query, res);
  if (!pagination || !validateFilters(req.query, res)) return;
  try {
    const examFilter = { published: true };
    if (req.query.semesterId) examFilter.semester = req.query.semesterId;
    if (req.query.courseId) examFilter.course = req.query.courseId;
    const examinations = await Examination.find(examFilter).select(
      "_id maxMarks passingMarks",
    );
    const examIds = examinations.map((item) => item._id);
    const summaryOnly = req.query.summaryOnly === "true";
    const resultQuery = examIds.length
      ? ExaminationResult.find({ examination: { $in: examIds } })
          .select(
            summaryOnly ? "marks examination" : "marks examination student",
          )
          .populate({
            path: "examination",
            populate: { path: "semester" },
          })
      : null;
    if (resultQuery && !summaryOnly) resultQuery.populate("student");
    const results = resultQuery
      ? await resultQuery.sort({ createdAt: -1 })
      : [];
    const studentIds = summaryOnly
      ? []
      : [
          ...new Set(
            results
              .filter((result) => result.student)
              .map((result) => String(result.student._id)),
          ),
        ];
    const attendanceSessionFilter = {};
    if (req.query.courseId) attendanceSessionFilter.course = req.query.courseId;
    if (req.query.semesterId)
      attendanceSessionFilter.semester = req.query.semesterId;
    const attendanceSessions = studentIds.length
      ? await AttendanceSession.find(attendanceSessionFilter).select("_id")
      : [];
    const attendanceRecords =
      studentIds.length && attendanceSessions.length
        ? await AttendanceRecord.find({
            student: { $in: studentIds },
            session: { $in: attendanceSessions.map((session) => session._id) },
          }).select("student status")
        : [];
    const attendanceByStudent = new Map();
    for (const record of attendanceRecords) {
      if (!record.student) continue;
      const studentId = String(record.student._id || record.student);
      if (!attendanceByStudent.has(studentId)) {
        attendanceByStudent.set(studentId, {
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
        });
      }
      const counts = attendanceByStudent.get(studentId);
      const status = record.status.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(counts, status))
        counts[status] += 1;
    }
    const grouped = new Map();
    if (!summaryOnly) {
      for (const result of results) {
        if (!result.student || !result.examination) continue;
        const studentId = String(result.student._id);
        if (!grouped.has(studentId)) {
          grouped.set(studentId, {
            student: result.student,
            percentages: [],
            failedAssessments: 0,
          });
        }
        const row = grouped.get(studentId);
        row.percentages.push(
          (result.marks / result.examination.maxMarks) * 100,
        );
        if (result.marks < result.examination.passingMarks)
          row.failedAssessments += 1;
      }
    }
    let performance = [...grouped.values()].map((item) => {
      const attendance = attendanceByStudent.get(String(item.student._id)) || {
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
      };
      const attendanceSessions =
        attendance.present + attendance.absent + attendance.late;
      const attendanceRate = attendanceSessions
        ? Math.round(
            ((attendance.present + attendance.late) / attendanceSessions) *
              10000,
          ) / 100
        : null;
      const evidenceExists =
        item.percentages.length > 0 || attendanceSessions > 0;
      const riskLevel = !evidenceExists
        ? "INSUFFICIENT_DATA"
        : (attendanceRate !== null && attendanceRate < 60) ||
            item.failedAssessments >= 2
          ? "HIGH"
          : (attendanceRate !== null && attendanceRate < 75) ||
              item.failedAssessments > 0
            ? "MEDIUM"
            : "LOW";
      const riskIndicators = [];
      if (attendanceRate !== null && attendanceRate < 75) {
        riskIndicators.push("Low attendance");
      }
      if (item.failedAssessments > 0) {
        riskIndicators.push(`${item.failedAssessments} failed assessment(s)`);
      }
      return {
        student: item.student,
        assessmentCount: item.percentages.length,
        averageAssessmentPercentage:
          Math.round(
            (item.percentages.reduce((sum, value) => sum + value, 0) /
              item.percentages.length) *
              100,
          ) / 100,
        failedAssessments: item.failedAssessments,
        attendanceRate,
        riskLevel,
        riskIndicators,
        gpa: null,
      };
    });
    if (req.query.department) {
      performance = performance.filter(
        (item) => item.student.department === req.query.department,
      );
    }
    const studentTwins = await Promise.allSettled(
      performance.map((item) => buildStudentTwin(item.student._id)),
    );
    performance = performance.map((item, index) => {
      const result = studentTwins[index];
      const twin = result && result.status === "fulfilled" ? result.value : null;
      const matchingCourses = (twin?.academic?.coursePerformance || []).filter(
        (course) =>
          (!req.query.courseId || String(course.course?._id || course.course) === String(req.query.courseId)) &&
          (!req.query.semesterId || String(course.semester?._id || course.semester) === String(req.query.semesterId)) &&
          course.status === "COMPLETED" && Number(course.creditHours) > 0,
      );
      const hours = matchingCourses.reduce((sum, course) => sum + Number(course.creditHours), 0);
      const weighted = matchingCourses.reduce((sum, course) => sum + Number(course.gradePoints) * Number(course.creditHours), 0);
      return { ...item, gpa: hours ? Math.round((weighted / hours) * 100) / 100 : null };
    });
    performance.sort(
      (left, right) =>
        left.averageAssessmentPercentage - right.averageAssessmentPercentage,
    );
    const semesterGroups = new Map();
    for (const result of results) {
      const semester = result.examination && result.examination.semester;
      if (!semester) continue;
      const key = String(semester._id || semester);
      if (!semesterGroups.has(key)) {
        semesterGroups.set(key, { semester, percentages: [] });
      }
      semesterGroups
        .get(key)
        .percentages.push((result.marks / result.examination.maxMarks) * 100);
    }
    const semesterTrend = [...semesterGroups.values()]
      .map(({ semester, percentages }) => ({
        semester,
        averageAssessmentPercentage:
          Math.round(
            (percentages.reduce((sum, value) => sum + value, 0) /
              percentages.length) *
              100,
          ) / 100,
      }))
      .sort(
        (left, right) =>
          new Date(left.semester.startDate) -
          new Date(right.semester.startDate),
      );
    const gpaSummary = await calculateAverageStudentGpa(
      req.query.department ? { department: req.query.department } : {},
      { courseId: req.query.courseId, semesterId: req.query.semesterId },
    );
    return res.status(200).json({
      success: true,
      averageGpa: gpaSummary.averageGpa,
      gpaUnavailableReason: gpaSummary.gpaUnavailableReason,
      semesterTrend,
      data: summaryOnly
        ? {
            data: [],
            meta: {
              page: pagination.page,
              limit: pagination.limit,
              total: 0,
              totalPages: 0,
            },
          }
        : paginate(performance, pagination),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to calculate academic performance analytics.",
    });
  }
};

module.exports = {
  getOverview,
  getEnrollmentAnalytics,
  getAttendanceAnalytics,
  getExaminationAnalytics,
  getAcademicPerformanceAnalytics,
  getRiskDistribution,
  getRecentActivity,
};
