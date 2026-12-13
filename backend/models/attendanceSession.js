const mongoose = require("mongoose");

const attendanceSessionSchema = new mongoose.Schema({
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
    sessionDate: {
        type: Date,
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    notes: {
        type: String,
        trim: true,
        default: ""
    }
}, { timestamps: true });

attendanceSessionSchema.index(
    { course: 1, semester: 1, sessionDate: 1, title: 1 },
    { unique: true }
);
attendanceSessionSchema.index({ course: 1, semester: 1, sessionDate: 1 });

module.exports = mongoose.model("AttendanceSession", attendanceSessionSchema);
