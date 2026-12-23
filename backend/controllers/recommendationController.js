const mongoose = require("mongoose");
const Recommendation = require("../models/recommendation");
const { buildStudentTwin } = require("../services/studentTwinService");
const {
  generateRecommendations,
} = require("../services/recommendationService");

const categoryByType = {
  ATTENDANCE: "Attendance",
  ASSESSMENT_SUPPORT: "Academic Performance",
  INCOMPLETE_ASSESSMENT: "Course Improvement",
  PERFORMANCE_TREND: "Academic Performance",
  INSUFFICIENT_DATA: "Academic Progress",
  MAINTAIN_PROGRESS: "Study Planning",
};

const validateStudentId = (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.studentId)) {
    res.status(400).json({ success: false, message: "Invalid student ID." });
    return false;
  }
  return true;
};

const listRecommendations = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    // Filters used for the recommendation list
    const filter = {};

    if (
      req.query.studentId &&
      mongoose.isObjectIdOrHexString(req.query.studentId)
    ) {
      filter.student = req.query.studentId;
    }

    if (req.query.category) {
      filter.category = req.query.category;
    }

    if (req.query.priority) {
      filter.priority = String(req.query.priority).toUpperCase();
    }

    if (req.query.status) {
      filter.status = String(req.query.status).toUpperCase();
    }

    if (req.query.search) {
      const search = String(req.query.search).trim();

      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
        { reason: { $regex: search, $options: "i" } },
      ];
    }

    // Statistics use the selected student only.
    // Priority, category, status and search filters do not
    // change the dashboard summary cards.
    const statsFilter = {};

    if (
      req.query.studentId &&
      mongoose.isObjectIdOrHexString(req.query.studentId)
    ) {
      statsFilter.student = req.query.studentId;
    }

    const [items, total, high, medium, low, completed, pending] =
      await Promise.all([
        Recommendation.find(filter)
          .populate("student", "name studentId department")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),

        Recommendation.countDocuments(statsFilter),

        Recommendation.countDocuments({
          ...statsFilter,
          priority: "HIGH",
        }),

        Recommendation.countDocuments({
          ...statsFilter,
          priority: "MEDIUM",
        }),

        Recommendation.countDocuments({
          ...statsFilter,
          priority: "LOW",
        }),

        Recommendation.countDocuments({
          ...statsFilter,
          status: "COMPLETED",
        }),

        Recommendation.countDocuments({
          ...statsFilter,
          status: "PENDING",
        }),
      ]);

    return res.json({
      success: true,
      data: items,
      pagination: {
        page,
        limit,
        total: await Recommendation.countDocuments(filter),
        pages: Math.ceil((await Recommendation.countDocuments(filter)) / limit),
      },
      stats: {
        total,
        high,
        medium,
        low,
        completed,
        pending,
      },
    });
  } catch (error) {
    console.error("List recommendations error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load recommendations.",
    });
  }
};

const getRecommendation = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    return res
      .status(400)
      .json({ success: false, message: "Invalid recommendation ID." });
  const item = await Recommendation.findById(req.params.id)
    .populate("student", "name email studentId department semester")
    .populate("course");
  if (!item) {
    req.params.studentId = req.params.id;
    return generateStudentRecommendations(req, res);
  }
  return res.json({ success: true, data: item });
};

const getStudentRecommendations = async (req, res) => {
  if (!validateStudentId(req, res)) return;
  const items = await Recommendation.find({ student: req.params.studentId })
    .populate("student", "name email studentId department semester")
    .populate("course")
    .sort({ createdAt: -1 });
  return res.json({ success: true, count: items.length, data: items });
};

const generateStudentRecommendations = async (req, res) => {
  if (!validateStudentId(req, res)) return;
  try {
    const twin = await buildStudentTwin(req.params.studentId);
    if (!twin)
      return res
        .status(404)
        .json({ success: false, message: "Student not found." });
    const generated = generateRecommendations(twin);
    const saved = [];

    for (const item of generated.recommendations) {
      const existing = await Recommendation.findOne({
        student: req.params.studentId,
        type: item.type,
      });
      if (existing) {
        if (!["DISMISSED", "COMPLETED"].includes(existing.status)) {
          existing.description = item.reason;
          existing.reason = item.reason;
          existing.suggestedAction = item.suggestedAction;
          existing.priority = item.priority;
          existing.evidence = item.evidence || {};
          await existing.save();
        }
        saved.push(existing);
        continue;
      }
      const created = await Recommendation.create({
        student: req.params.studentId,
        type: item.type,
        category: categoryByType[item.type] || "Study Planning",
        title: item.title,
        description: item.reason,
        reason: item.reason,
        suggestedAction: item.suggestedAction,
        priority: item.priority,
        status: "PENDING",
        evidence: item.evidence || {},
        history: [
          {
            status: "PENDING",
            changedAt: new Date(),
            changedBy: req.user ? req.user._id : null,
          },
        ],
      });
      saved.push(created);
    }
    return res.json({
      success: true,
      message: "Recommendations generated and checked for duplicates.",
      data: saved,
    });
  } catch (error) {
    if (error.name === "CastError" || error.name === "ValidationError") {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res
      .status(500)
      .json({
        success: false,
        message: "Unable to generate student recommendations.",
      });
  }
};

const updateRecommendationStatus = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    return res
      .status(400)
      .json({ success: false, message: "Invalid recommendation ID." });
  const status = String(req.body.status || "").toUpperCase();
  if (!["PENDING", "IN_PROGRESS", "COMPLETED", "DISMISSED"].includes(status)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid recommendation status." });
  }
  const item = await Recommendation.findById(req.params.id);
  if (!item)
    return res
      .status(404)
      .json({ success: false, message: "Recommendation not found." });
  item.status = status;
  item.history.push({
    status,
    changedAt: new Date(),
    changedBy: req.user ? req.user._id : null,
  });
  await item.save();
  return res.json({
    success: true,
    message: "Recommendation status updated.",
    data: item,
  });
};

const deleteRecommendation = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    return res
      .status(400)
      .json({ success: false, message: "Invalid recommendation ID." });
  const item = await Recommendation.findByIdAndDelete(req.params.id);
  if (!item)
    return res
      .status(404)
      .json({ success: false, message: "Recommendation not found." });
  return res.json({
    success: true,
    message: "Recommendation deleted.",
    data: item,
  });
};

const getLegacyRecommendations = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.studentId)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid student ID." });
  }
  try {
    const twin = await buildStudentTwin(req.params.studentId);
    if (!twin)
      return res
        .status(404)
        .json({ success: false, message: "Student not found." });
    return res
      .status(200)
      .json({ success: true, data: generateRecommendations(twin) });
  } catch (error) {
    if (error.name === "CastError" || error.name === "ValidationError") {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res
      .status(500)
      .json({
        success: false,
        message: "Unable to generate student recommendations.",
      });
  }
};

module.exports = {
  listRecommendations,
  getRecommendation,
  getStudentRecommendations,
  generateStudentRecommendations,
  updateRecommendationStatus,
  deleteRecommendation,
  getLegacyRecommendations,
};
