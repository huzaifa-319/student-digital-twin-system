const User = require("../models/user");
const { signToken } = require("../middleware/auth");

const login = async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!email || !password) {
        return res.status(400).json({ success: false, message: "Email and password are required." });
    }

    try {
        const user = await User.findOne({ email }).select("+password");
        if (!user || user.status !== "ACTIVE" || !(await user.comparePassword(password))) {
            return res.status(401).json({ success: false, message: "Invalid email or password." });
        }
        user.lastLoginAt = new Date();
        await user.save();
        return res.json({
            success: true,
            data: { token: signToken(user), user: toPublicUser(user) }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to sign in." });
    }
};

const me = (req, res) => res.json({ success: true, data: toPublicUser(req.user) });

const toPublicUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    studentId: user.studentId,
    status: user.status,
    lastLoginAt: user.lastLoginAt
});

module.exports = { login, me, toPublicUser };
