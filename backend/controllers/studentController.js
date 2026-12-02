
const Student = require("../models/student");

// Register a new student
const registerStudent = async (req, res) => {
    try {

        // Get student data from request body
        const { name, email, studentId, department, semester } = req.body;

        // Create a new student
        const student = await Student.create({
            name,
            email,
            studentId,
            department,
            semester
        });

        // Send success response
        res.status(201).json({
            success: true,
            message: "Student registered successfully!",
            data: student
        });

    } catch (error) {

        // Handle duplicate email or student ID
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email or Student ID already exists."
            });
        }

        // Handle other errors
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// Get all registered students
const getAllStudents = async (req, res) => {
    try {
        const students = await Student.find();

        res.status(200).json({
            success: true,
            count: students.length,
            data: students
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const getStudentById = async (req, res) => {
    try {
        const student = await Student.findById(req.params.id);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            data: student
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// Update student
const updateStudent = async (req, res) => {
    try {
        const student = await Student.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Student updated successfully!",
            data: student
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


 // Delete student
const deleteStudent = async (req, res) => {
    try {
        const student = await Student.findByIdAndDelete(
            req.params.id
        );

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Student deleted successfully!",
            data: student
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};




// Export controller
module.exports = { registerStudent, getAllStudents, getStudentById, updateStudent,deleteStudent   }; 
