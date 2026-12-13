const mongoose = require("mongoose");

const semesterSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    academicYear: {
        type: String,
        required: true,
        trim: true
    },
    startDate: {
        type: Date,
        required: true
    },
    endDate: {
        type: Date,
        required: true
    },
    enrollmentStartDate: {
        type: Date,
        required: true
    },
    enrollmentEndDate: {
        type: Date,
        required: true
    },
    status: {
        type: String,
        enum: ["Planned", "Current", "Completed"],
        default: "Planned",
        required: true
    }
}, { timestamps: true });

semesterSchema.index({ name: 1, academicYear: 1 }, { unique: true });
semesterSchema.index(
    { status: 1 },
    { unique: true, partialFilterExpression: { status: "Current" } }
);

semesterSchema.pre("validate", function () {
    if (this.startDate && this.endDate && this.startDate >= this.endDate) {
        this.invalidate("endDate", "End date must be after the start date.");
    }

    if (this.enrollmentStartDate && this.enrollmentEndDate
        && this.enrollmentStartDate > this.enrollmentEndDate) {
        this.invalidate(
            "enrollmentEndDate",
            "Enrollment end date must be on or after the enrollment start date."
        );
    }

});

module.exports = mongoose.model("Semester", semesterSchema);
