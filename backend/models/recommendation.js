const mongoose = require("mongoose");

const recommendationSchema = new mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    type: { type: String, required: true, index: true },
    category: { type: String, required: true, enum: ["Academic Performance", "Attendance", "Course Improvement", "Academic Progress", "Study Planning"], index: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    reason: { type: String, required: true },
    suggestedAction: { type: String, required: true },
    priority: { type: String, required: true, enum: ["HIGH", "MEDIUM", "LOW"], index: true },
    status: { type: String, required: true, enum: ["PENDING", "IN_PROGRESS", "COMPLETED", "DISMISSED"], default: "PENDING", index: true },
    evidence: { type: mongoose.Schema.Types.Mixed, default: {} },
    course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", default: null },
    history: [{
        status: { type: String, enum: ["PENDING", "IN_PROGRESS", "COMPLETED", "DISMISSED"], required: true },
        changedAt: { type: Date, default: Date.now },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
    }]
}, { timestamps: true });

recommendationSchema.index({ student: 1, type: 1 }, { unique: false });

module.exports = mongoose.model("Recommendation", recommendationSchema);
