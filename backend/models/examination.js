const mongoose = require("mongoose");

const examinationSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    semester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Semester",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    assessmentCategory: {
      type: String,
      enum: [
        "Assignment",
        "Quiz",
        "Midterm",
        "Final",
        "Project",
        "Lab",
        "Other",
      ],
      default: "Other",
      required: true,
    },
    weightPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
      required: true,
    },
    examDate: {
      type: Date,
      required: true,
    },
    maxMarks: {
      type: Number,
      required: true,
      min: [0.01, "Maximum marks must be greater than zero."],
    },
    passingMarks: {
      type: Number,
      required: true,
      min: [0, "Passing marks cannot be negative."],
    },
    published: {
      type: Boolean,
      default: false,
      required: true,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

examinationSchema.index(
  { course: 1, semester: 1, examDate: 1, title: 1 },
  { unique: true },
);
examinationSchema.index({ semester: 1, published: 1, examDate: 1 });
examinationSchema.pre("validate", function () {
  if (this.passingMarks > this.maxMarks) {
    this.invalidate(
      "passingMarks",
      "Passing marks cannot exceed maximum marks.",
    );
  }
});

module.exports = mongoose.model("Examination", examinationSchema);
