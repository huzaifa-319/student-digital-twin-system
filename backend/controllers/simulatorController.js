const mongoose = require("mongoose");
const { calculateScenario } = require("../services/simulatorService");

const calculateSimulation = async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)
        || Object.keys(body).some((field) => !["studentId", "semesterId", "scenarios"].includes(field))
        || !mongoose.isObjectIdOrHexString(body.studentId)
        || (body.semesterId !== undefined && !mongoose.isObjectIdOrHexString(body.semesterId))
        || !Array.isArray(body.scenarios) || !body.scenarios.length) {
        return res.status(400).json({
            success: false,
            message: "A valid studentId and a non-empty scenarios array are required."
        });
    }
    const seenCourses = new Set();
    for (const scenario of body.scenarios) {
        if (!scenario || typeof scenario !== "object" || Array.isArray(scenario)
            || Object.keys(scenario).some((field) => !["courseId", "scorePercent"].includes(field))
            || !mongoose.isObjectIdOrHexString(scenario.courseId)
            || typeof scenario.scorePercent !== "number"
            || !Number.isFinite(scenario.scorePercent)
            || scenario.scorePercent < 0
            || scenario.scorePercent > 100) {
            return res.status(400).json({
                success: false,
                message: "Each scenario requires a valid courseId and scorePercent from 0 to 100."
            });
        }
        if (seenCourses.has(String(scenario.courseId))) {
            return res.status(400).json({
                success: false,
                message: "A course can only appear once in a simulation."
            });
        }
        seenCourses.add(String(scenario.courseId));
    }

    try {
        const result = await calculateScenario(body);
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ success: false, message: error.message });
        }
        return res.status(500).json({
            success: false,
            message: "Unable to calculate academic scenario."
        });
    }
};

module.exports = { calculateSimulation };
