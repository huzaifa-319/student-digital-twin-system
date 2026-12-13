const generateRecommendations = (twin) => {
    const recommendations = [];
    const { attendance, examinations, trend, risk } = twin;

    if (attendance.attendanceRate !== null && attendance.attendanceRate < 75) {
        recommendations.push({
            type: "ATTENDANCE",
            priority: attendance.attendanceRate < 60 ? "HIGH" : "MEDIUM",
            title: "Improve course attendance",
            reason: `Recorded attendance is ${attendance.attendanceRate}%, below the 75% support threshold.`,
            suggestedAction: "Meet the course instructor or advisor to plan attendance for upcoming sessions.",
            evidence: {
                attendanceRate: attendance.attendanceRate,
                recordedSessions: attendance.totalSessions
            }
        });
    }

    if (examinations.failedAssessmentCount > 0) {
        recommendations.push({
            type: "ASSESSMENT_SUPPORT",
            priority: examinations.failedAssessmentCount >= 2 ? "HIGH" : "MEDIUM",
            title: "Review assessment performance",
            reason: `${examinations.failedAssessmentCount} published result(s) are below the assessment passing marks.`,
            suggestedAction: "Review the marked assessments with the instructor and agree on focused practice or academic support.",
            evidence: {
                failedAssessments: examinations.failedAssessmentCount,
                publishedAssessments: examinations.publishedResults.length
            }
        });
    }

    if (examinations.incompleteAssessments.length > 0) {
        recommendations.push({
            type: "INCOMPLETE_ASSESSMENT",
            priority: "MEDIUM",
            title: "Check incomplete published assessments",
            reason: `${examinations.incompleteAssessments.length} published assessment(s) have no result recorded for an active course enrollment.`,
            suggestedAction: "Confirm the assessment submission or result status with the course instructor.",
            evidence: { incompleteAssessments: examinations.incompleteAssessments.length }
        });
    }

    if (trend.direction === "DECLINING") {
        recommendations.push({
            type: "PERFORMANCE_TREND",
            priority: "MEDIUM",
            title: "Address the downward assessment trend",
            reason: `The average published assessment percentage declined by ${Math.abs(trend.change)} percentage points across recorded semesters.`,
            suggestedAction: "Discuss recent results with an academic advisor and set a short-term study plan.",
            evidence: {
                percentagePointChange: trend.change,
                semesters: trend.points.length
            }
        });
    }

    const hasAssessmentOrAttendanceData = (
        attendance.totalSessions > 0 || examinations.publishedResults.length > 0
    );
    if (!hasAssessmentOrAttendanceData) {
        recommendations.push({
            type: "INSUFFICIENT_DATA",
            priority: "LOW",
            title: "Collect academic records before assessing risk",
            reason: "There are no recorded attendance sessions or published examination results for this student.",
            suggestedAction: "Record attendance and publish assessment results as they become available, then review the profile again.",
            evidence: { recordedSessions: 0, publishedAssessments: 0 }
        });
    } else if (recommendations.length === 0) {
        recommendations.push({
            type: "MAINTAIN_PROGRESS",
            priority: "LOW",
            title: "Maintain current academic progress",
            reason: "Available attendance and published assessment records show no current rule-based risk indicators.",
            suggestedAction: "Continue the current study routine and review the profile when new academic records are added.",
            evidence: {
                attendanceRate: attendance.attendanceRate,
                publishedAssessments: examinations.publishedResults.length
            }
        });
    }

    return {
        student: twin.student,
        riskLevel: risk.level,
        assessmentMethod: "Explainable rules applied to recorded attendance and published results; not a machine-learning prediction.",
        gpa: twin.academic.currentCgpa,
        gpaAvailable: twin.academic.gpaAvailable,
        recommendations
    };
};

module.exports = { generateRecommendations };
