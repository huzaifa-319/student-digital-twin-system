
const express = require('express');
const router = express.Router();

const {
    registerStudent,
    getAllStudents,
    getStudentById,
    updateStudent,
    deleteStudent
} = require('../controllers/studentController');

// Register student
router.post('/register', registerStudent);

// Get all students
router.get('/', getAllStudents);

// Get student by ID
router.get('/:id', getStudentById);

// Update student
router.put('/:id', updateStudent);

router.delete('/:id', deleteStudent);

module.exports = router;
