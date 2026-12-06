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
            min: [1, "Credit hours must be at least 1."]
        },
        instructor: {
            type: String,
            trim: true
        },
        semester: {
            type: Number,
            required: true,
            min: [1, "Semester must be at least 1."]
        },
        academicYear: {
            type: String,
            required: true,
            trim: true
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

module.exports = mongoose.model("Course", courseSchema);
