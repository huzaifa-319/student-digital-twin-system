const mongoose = require("mongoose");

const examinationResultSchema = new mongoose.Schema({
    examination: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Examination",
        required: true
    },
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    enrollment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Enrollment",
        required: true
    },
    marks: {
        type: Number,
        required: true,
        min: [0, "Marks cannot be negative."]
    },
    grade: {
        type: String,
        trim: true,
        maxlength: [10, "Grade cannot exceed 10 characters."]
    }
}, { timestamps: true });

examinationResultSchema.index({ examination: 1, student: 1 }, { unique: true });
examinationResultSchema.index({ student: 1, createdAt: -1 });

module.exports = mongoose.model("ExaminationResult", examinationResultSchema);
