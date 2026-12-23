const Settings = require("../models/settings");

const getSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();

    if (!settings) {
      settings = await Settings.create({});
    }

    const data = settings.toObject();

    if (!req.user) {
      delete data.passwordPolicy;
      delete data.updatedBy;
    }

    return res.json({ success: true, data });
  } catch (error) {
    console.error("Get settings error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load settings.",
    });
  }
};

const updateSettings = async (req, res) => {
  try {
    const { attendanceThreshold, recommendationThreshold, gradingRules } =
      req.body;

    if (
      attendanceThreshold !== undefined &&
      (!Number.isFinite(attendanceThreshold) ||
        attendanceThreshold < 0 ||
        attendanceThreshold > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Attendance threshold must be between 0 and 100.",
      });
    }

    if (
      recommendationThreshold !== undefined &&
      (!Number.isFinite(recommendationThreshold) ||
        recommendationThreshold < 0 ||
        recommendationThreshold > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Recommendation threshold must be between 0 and 100.",
      });
    }

    // Validate grading rules
    if (gradingRules !== undefined) {
      if (!Array.isArray(gradingRules) || gradingRules.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Grading rules must be a non-empty array.",
        });
      }

      for (const rule of gradingRules) {
        if (
          !rule.grade ||
          !Number.isFinite(rule.minPercentage) ||
          !Number.isFinite(rule.maxPercentage) ||
          !Number.isFinite(rule.gradePoints) ||
          rule.minPercentage < 0 ||
          rule.maxPercentage > 100 ||
          rule.minPercentage > rule.maxPercentage ||
          rule.gradePoints < 0 ||
          rule.gradePoints > 4
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Invalid grading rule. Check grade, percentage ranges and grade points.",
          });
        }
      }

      const sortedRules = [...gradingRules].sort(
        (a, b) => a.minPercentage - b.minPercentage,
      );

      for (let i = 1; i < sortedRules.length; i++) {
        if (sortedRules[i].minPercentage <= sortedRules[i - 1].maxPercentage) {
          return res.status(400).json({
            success: false,
            message: "Grading percentage ranges must not overlap.",
          });
        }
      }

      const grades = gradingRules.map((rule) =>
        String(rule.grade).trim().toUpperCase(),
      );

      if (new Set(grades).size !== grades.length) {
        return res.status(400).json({
          success: false,
          message: "Grade names must be unique.",
        });
      }
    }

    const allowed = [
      "universityName",
      "logoUrl",
      "institutionEmail",
      "contactNumber",
      "address",
      "academicYear",
      "defaultSemester",
      "timezone",
      "attendanceThreshold",
      "recommendationThreshold",
      "gradingScale",
      "gradingRules",
      "passwordPolicy",
      "notifications",
      "appearance",
    ];

    const updates = {
      updatedBy: req.user._id,
    };

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const settings = await Settings.findOneAndUpdate({}, updates, {
      returnDocument: "after",
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    });

    return res.json({
      success: true,
      message: "Settings saved successfully.",
      data: settings,
    });
  } catch (error) {
    console.error("Update settings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update settings.",
    });
  }
};

module.exports = {
  getSettings,
  updateSettings,
};
