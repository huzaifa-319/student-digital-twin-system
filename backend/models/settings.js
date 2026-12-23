const mongoose = require("mongoose");

const settingsSchema = new mongoose.Schema(
  {
    universityName: { type: String, default: "Quaid-i-Azam University" },
    logoUrl: { type: String, default: "" },
    institutionEmail: { type: String, default: "" },
    contactNumber: { type: String, default: "" },
    address: { type: String, default: "" },
    academicYear: { type: String, default: "" },
    defaultSemester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Semester",
      default: null,
    },
    timezone: { type: String, default: "UTC" },
    attendanceThreshold: { type: Number, default: 75, min: 0, max: 100 },
    recommendationThreshold: { type: Number, default: 50, min: 0, max: 100 },
    gradingScale: { type: String, default: "4.0 GPA scale" },
    gradingRules: {
      type: [
        {
          grade: {
            type: String,
            required: true,
          },
          minPercentage: {
            type: Number,
            required: true,
            min: 0,
            max: 100,
          },
          maxPercentage: {
            type: Number,
            required: true,
            min: 0,
            max: 100,
          },
          gradePoints: {
            type: Number,
            required: true,
            min: 0,
            max: 4,
          },
        },
      ],
      default: [
        { grade: "A", minPercentage: 80, maxPercentage: 100, gradePoints: 4.0 },
        {
          grade: "A-",
          minPercentage: 76,
          maxPercentage: 79.99,
          gradePoints: 3.8,
        },
        {
          grade: "B+",
          minPercentage: 72,
          maxPercentage: 75.99,
          gradePoints: 3.5,
        },
        {
          grade: "B",
          minPercentage: 68,
          maxPercentage: 71.99,
          gradePoints: 3.0,
        },
        {
          grade: "B-",
          minPercentage: 64,
          maxPercentage: 67.99,
          gradePoints: 2.8,
        },
        {
          grade: "C+",
          minPercentage: 60,
          maxPercentage: 63.99,
          gradePoints: 2.5,
        },
        {
          grade: "C",
          minPercentage: 55,
          maxPercentage: 59.99,
          gradePoints: 2.0,
        },
        {
          grade: "D",
          minPercentage: 50,
          maxPercentage: 54.99,
          gradePoints: 1.0,
        },
        {
          grade: "F",
          minPercentage: 0,
          maxPercentage: 49.99,
          gradePoints: 0.0,
        },
      ],
    },
    passwordPolicy: {
      type: mongoose.Schema.Types.Mixed,
      default: { minimumLength: 8 },
    },
    notifications: {
      email: { type: Boolean, default: true },
      academicAlerts: { type: Boolean, default: true },
      attendanceAlerts: { type: Boolean, default: true },
      examinationResults: { type: Boolean, default: true },
      recommendations: { type: Boolean, default: true },
    },
    appearance: {
      theme: {
        type: String,
        enum: ["light", "dark", "system"],
        default: "light",
      },
      sidebarCompact: { type: Boolean, default: false },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Settings", settingsSchema);
