const mongoose = require("mongoose");

const attendanceRecordSchema = new mongoose.Schema({
    session: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "AttendanceSession",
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
    status: {
        type: String,
        enum: ["PRESENT", "ABSENT", "LATE", "EXCUSED"],
        required: true
    },
    note: {
        type: String,
        trim: true,
        default: ""
    }
}, { timestamps: true });

attendanceRecordSchema.index({ session: 1, student: 1 }, { unique: true });
attendanceRecordSchema.index({ student: 1, createdAt: -1 });
attendanceRecordSchema.index({ enrollment: 1 });

module.exports = mongoose.model("AttendanceRecord", attendanceRecordSchema);
