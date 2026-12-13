const mongoose = require("mongoose");

const courseSchema = new mongoose.Schema(
    {
        courseCode: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },
        courseName: {
            type: String,
            required: true,
            trim: true
        },
        department: {
            type: String,
            required: true,
            trim: true
        },
        creditHours: {
            type: Number,
            required: true,
            min: [0.01, "Credit hours must be greater than 0."]
        },
        instructor: {
            type: String,
            trim: true
        },
        semester: {
            type: Number,
            required: true,
            min: [1, "Semester must be at least 1."],
            validate: {
                validator: Number.isInteger,
                message: "Semester must be a whole number."
            }
        },
        academicYear: {
            type: String,
            required: true,
            trim: true
        },
        enrolledStudents: {
            type: Number,
            default: 0,
            min: [0, "Enrolled students cannot be negative."],
            validate: {
                validator: Number.isInteger,
                message: "Enrolled students must be a whole number."
            }
        },
        capacity: {
            type: Number,
            default: 60,
            min: [1, "Capacity must be at least 1."],
            validate: {
                validator: Number.isInteger,
                message: "Capacity must be a whole number."
            }
        },
        status: {
            type: String,
            enum: ["Active", "Inactive"],
            default: "Active",
            required: true
        }
    },
    { timestamps: true }
);

courseSchema.pre("validate", function () {
    if (this.enrolledStudents > this.capacity) {
        this.invalidate(
            "enrolledStudents",
            "Enrolled students cannot exceed course capacity."
        );
    }
});

module.exports = mongoose.model("Course", courseSchema);
