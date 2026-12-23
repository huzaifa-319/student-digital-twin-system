const jwt = require("jsonwebtoken");
const User = require("../models/user");

const getSecret = () => process.env.JWT_SECRET || "sdts-development-secret";

const authenticate = async (req, res, next) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ success: false, message: "Authentication required." });

    try {
        const payload = jwt.verify(token, getSecret());
        const user = await User.findById(payload.sub);
        if (!user || user.status !== "ACTIVE") {
            return res.status(401).json({ success: false, message: "Account is unavailable." });
        }
        req.user = user;
        next();
    } catch {
        return res.status(401).json({ success: false, message: "Invalid or expired authentication token." });
    }
};

const authorize = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({ success: false, message: "You do not have permission to perform this action." });
    }
    next();
};

const signToken = (user) => jwt.sign(
    { sub: user._id.toString(), role: user.role },
    getSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "8h" }
);

module.exports = { authenticate, authorize, signToken };
