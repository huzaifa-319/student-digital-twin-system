const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: ["SUPER_ADMIN", "ADMIN", "FACULTY", "STUDENT"], default: "STUDENT", index: true },
    department: { type: String, default: "", trim: true },
    studentId: { type: String, default: "", trim: true },
    status: { type: String, required: true, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", index: true },
    lastLoginAt: { type: Date, default: null }
}, { timestamps: true });

userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function (candidate) {
    return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model("User", userSchema);
