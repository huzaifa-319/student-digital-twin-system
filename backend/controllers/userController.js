const mongoose = require("mongoose");
const User = require("../models/user");
const { toPublicUser } = require("./authController");

const validRoles = ["SUPER_ADMIN", "ADMIN", "FACULTY", "STUDENT"];

const listUsers = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
        const filter = {};
        if (req.query.role && validRoles.includes(String(req.query.role).toUpperCase())) {
            filter.role = String(req.query.role).toUpperCase();
        }
        if (req.query.status && ["ACTIVE", "INACTIVE"].includes(String(req.query.status).toUpperCase())) {
            filter.status = String(req.query.status).toUpperCase();
        }
        if (req.query.department) {
            filter.department = { $regex: String(req.query.department), $options: "i" };
        }
        if (req.query.search) {
            const search = String(req.query.search).trim();
            filter.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
                { studentId: { $regex: search, $options: "i" } }
            ];
        }

        const [users, total, active, inactive, administrators, faculty, students] = await Promise.all([
            User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
            User.countDocuments(filter),
            User.countDocuments({ status: "ACTIVE" }),
            User.countDocuments({ status: "INACTIVE" }),
            User.countDocuments({ role: { $in: ["SUPER_ADMIN", "ADMIN"] } }),
            User.countDocuments({ role: "FACULTY" }),
            User.countDocuments({ role: "STUDENT" })
        ]);

        return res.json({
            success: true,
            data: users.map(toPublicUser),
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
            stats: { total, active, inactive, administrators, faculty, students }
        });
    } catch {
        return res.status(500).json({ success: false, message: "Unable to load users." });
    }
};

const getUser = async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ success: false, message: "Invalid user ID." });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    return res.json({ success: true, data: toPublicUser(user) });
};

const createUser = async (req, res) => {
    const { name, email, password, role, department, studentId, status } = req.body;
    if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: "Name, email, and password are required." });
    }
    if (!validRoles.includes(role)) {
        return res.status(400).json({ success: false, message: "Invalid role." });
    }
    if (String(password).length < 8) {
        return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
    }
    if (role === "STUDENT" && !studentId) {
        return res.status(400).json({ success: false, message: "Student ID is required for student accounts." });
    }
    try {
        const user = await User.create({
            name: String(name).trim(),
            email: String(email).trim().toLowerCase(),
            password,
            role,
            department: department ? String(department).trim() : "",
            studentId: studentId ? String(studentId).trim() : "",
            status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE"
        });
        return res.status(201).json({ success: true, message: "User created successfully.", data: toPublicUser(user) });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "A user with this email or student ID already exists." });
        if (error.name === "ValidationError") return res.status(400).json({ success: false, message: error.message });
        return res.status(500).json({ success: false, message: "Unable to create user." });
    }
};

const updateUser = async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ success: false, message: "Invalid user ID." });
    const allowed = ["name", "email", "role", "department", "studentId", "status", "password"];
    const updates = {};
    for (const key of allowed) {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    if (updates.role && !validRoles.includes(updates.role)) return res.status(400).json({ success: false, message: "Invalid role." });
    if (updates.password && String(updates.password).length < 8) return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
    if (updates.email) updates.email = String(updates.email).trim().toLowerCase();
    if (updates.status && !["ACTIVE", "INACTIVE"].includes(updates.status)) return res.status(400).json({ success: false, message: "Invalid account status." });
    try {
        const user = await User.findById(req.params.id).select("+password");
        if (!user) return res.status(404).json({ success: false, message: "User not found." });
        Object.assign(user, updates);
        await user.save();
        return res.json({ success: true, message: "User updated successfully.", data: toPublicUser(user) });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "A user with this email or student ID already exists." });
        return res.status(400).json({ success: false, message: error.message });
    }
};

const deleteUser = async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ success: false, message: "Invalid user ID." });
    if (String(req.user._id) === String(req.params.id)) return res.status(400).json({ success: false, message: "You cannot deactivate or delete your own account." });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    if (req.query.hard === "true") {
        await User.deleteOne({ _id: user._id });
        return res.json({ success: true, message: "User permanently deleted." });
    }
    user.status = "INACTIVE";
    await user.save();
    return res.json({ success: true, message: "User account deactivated.", data: toPublicUser(user) });
};

module.exports = { listUsers, getUser, createUser, updateUser, deleteUser };
