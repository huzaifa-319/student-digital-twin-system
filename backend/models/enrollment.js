const mongoose = require("mongoose");

const enrollmentSchema = new mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Course",
        required: true
    },
    semester: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Semester",
        required: true
    },
    enrolledAt: {
        type: Date,
        required: true,
        default: Date.now
    },
    status: {
        type: String,
        enum: ["Active", "Withdrawn", "Completed"],
        default: "Active",
        required: true
    }
}, { timestamps: true });

enrollmentSchema.index(
    { student: 1, course: 1, semester: 1 },
    { unique: true }
);
enrollmentSchema.index({ student: 1, status: 1 });
enrollmentSchema.index({ course: 1, semester: 1, status: 1 });

module.exports = mongoose.model("Enrollment", enrollmentSchema);
