const mongoose = require("mongoose");
const { buildStudentTwin } = require("../services/studentTwinService");
const { generateRecommendations } = require("../services/recommendationService");

const getRecommendations = async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.studentId)) {
        return res.status(400).json({ success: false, message: "Invalid student ID." });
    }
    try {
        const twin = await buildStudentTwin(req.params.studentId);
        if (!twin) {
            return res.status(404).json({ success: false, message: "Student not found." });
        }
        return res.status(200).json({
            success: true,
            data: generateRecommendations(twin)
        });
    } catch (error) {
        if (error.name === "CastError" || error.name === "ValidationError") {
            return res.status(400).json({ success: false, message: error.message });
        }
        return res.status(500).json({
            success: false,
            message: "Unable to generate student recommendations."
        });
    }
};

module.exports = { getRecommendations };
