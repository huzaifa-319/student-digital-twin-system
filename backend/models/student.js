
const mongoose = require("mongoose");

// Define Student Schema
const studentSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true
    },

    email: {
        type: String,
        required: true,
        unique: true
    },

    studentId: {
        type: String,
        required: true,
        unique: true
    },

    department: {
        type: String,
        required: true
    },

    semester: {
        type: Number,
        required: true
    }

}, { timestamps: true });

// Create Student Model
const Student = mongoose.model("Student", studentSchema);

// Export Model
module.exports = Student;
