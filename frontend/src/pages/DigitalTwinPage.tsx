import { useEffect, useState } from "react";
import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Metric } from "../components/ui/Metric";
import { PageHead } from "../components/ui/PageHead";
import {
  getStudents,
  getStudentTwin,
  type Student,
  type StudentTwinData,
} from "../services/api";

export function DigitalTwinPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [twin, setTwin] = useState<StudentTwinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const response = await getStudents();
        setStudents(response.data);

        if (response.data.length > 0) {
          setSelectedStudentId(response.data[0]._id);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load students.",
        );
        setLoading(false);
      }
    };

    void loadStudents();
  }, []);

  useEffect(() => {
    if (!selectedStudentId) return;

    const loadTwin = async () => {
      setLoading(true);
      setError("");
      setTwin(null);

      try {
        const response = await getStudentTwin(selectedStudentId);
        setTwin(response.data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load student digital twin.",
        );
      } finally {
        setLoading(false);
      }
    };

    void loadTwin();
  }, [selectedStudentId]);

  const student = twin?.student;

  const initials =
    student?.name
      ?.split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "ST";

  const attendanceRate = twin?.attendance.attendanceRate;

  const riskTone =
    twin?.risk.level === "LOW"
      ? "low"
      : twin?.risk.level === "HIGH"
        ? "high"
        : "medium";

  return (
    <>
      <PageHead
        title="Student Digital Twin"
        sub="A unified, real-time view of each student's academic journey."
      />

      {error && (
        <div className="card" role="alert" style={{ padding: 16 }}>
          {error}
        </div>
      )}

      {students.length === 0 && !loading && !error && (
        <div className="card" style={{ padding: 24 }}>
          <h3>No students found</h3>
          <p>Add students before viewing their digital twin.</p>
        </div>
      )}

      {students.length > 0 && (
        <>
          <div className="twin-hero card">
            <div className="twin-person">
              <Avatar initials={initials} color="#4f46e5" />

              <div>
                <span className="eyebrow">
                  {student?.studentId ?? "Loading student..."}
                </span>

                <h2>{student?.name ?? "Loading..."}</h2>

                <p>{student?.department ?? "Department unavailable"}</p>

                {twin && (
                  <div>
                    <Badge tone={riskTone}>
                      {twin.risk.level.replaceAll("_", " ")} risk
                    </Badge>

                    <Badge tone="blue">
                      {twin.currentCourses.length > 0
                        ? "Currently enrolled"
                        : "No active courses"}
                    </Badge>
                  </div>
                )}
              </div>
            </div>

            <div className="twin-select">
              <span>View student</span>

              <select
                value={selectedStudentId}
                onChange={(event) => setSelectedStudentId(event.target.value)}
              >
                {students.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="card" style={{ padding: 24 }}>
              Loading student digital twin...
            </div>
          ) : (
            twin && (
              <>
                <div className="metrics-grid">
                  <Metric
                    label="Cumulative GPA"
                    value={
                      twin.academic.currentCgpa === null
                        ? "N/A"
                        : twin.academic.currentCgpa.toFixed(2)
                    }
                    change={
                      twin.academic.gpaAvailable
                        ? "Academic record"
                        : "Grading scale not configured"
                    }
                    icon="award"
                    tone="purple"
                  />

                  <Metric
                    label="Attendance"
                    value={
                      attendanceRate === null ? "N/A" : `${attendanceRate}%`
                    }
                    change={`${twin.attendance.totalSessions} recorded sessions`}
                    icon="check"
                    tone="green"
                  />

                  <Metric
                    label="Credits earned"
                    value={String(twin.academic.completedCourseCreditHours)}
                    change="Completed courses"
                    icon="book"
                    tone="blue"
                  />

                  <Metric
                    label="Assessment average"
                    value={
                      twin.examinations.averageAssessmentPercentage === null
                        ? "N/A"
                        : `${twin.examinations.averageAssessmentPercentage}%`
                    }
                    change={`${twin.examinations.publishedResults.length} published results`}
                    icon="trend"
                    tone="orange"
                  />
                </div>

                <div className="grid-2 wide-left">
                  <section className="card panel">
                    <h3>Academic performance</h3>
                    <p>Assessment performance and GPA by semester</p>
                    {twin.trend.points.length === 0 ? (
                      <p>No published assessment history available.</p>
                    ) : (
                      <div className="details compact">
                        {twin.trend.points.map((point, index) => (
                          <p key={point.semester._id}>
                            <span>
                              {point.semester.name} ·{" "}
                              {point.semester.academicYear}
                            </span>
                            <b>
                              {point.averageAssessmentPercentage}%
                              <span style={{ marginLeft: 10 }}>
                                GPA:{" "}
                                {twin.academic.semesterPerformance
                                  .find(
                                    (item) =>
                                      item.semester._id === point.semester._id,
                                  )
                                  ?.gpa?.toFixed(2) ?? "Pending"}
                              </span>
                            </b>
                          </p>
                        ))}
                      </div>
                    )}

                    <Badge tone="blue">
                      Trend: {twin.trend.direction.replaceAll("_", " ")}
                    </Badge>
                  </section>

                  <section className="card panel">
                    <h3>Academic progress</h3>

                    <div className="big-progress">
                      <div>
                        <strong>
                          {twin.progress.degreeCompletionPercentage === null
                            ? "N/A"
                            : `${twin.progress.degreeCompletionPercentage}%`}
                        </strong>
                        <span>Degree complete</span>
                      </div>
                    </div>

                    <div className="details compact">
                      <p>
                        <span>Completed credit hours</span>
                        <b>{twin.progress.completedCourseCreditHours}</b>
                      </p>
                      <p>
                        <span>Current courses</span>
                        <b>{twin.progress.currentCourseCount}</b>
                      </p>
                      <p>
                        <span>Degree progress</span>
                        <b>{twin.progress.unavailableReason || "Available"}</b>
                      </p>
                    </div>
                  </section>
                </div>
                <section className="card panel">
                  <h3>Weighted course performance</h3>
                  <p>Final course grades calculated using assessment weights</p>

                  {twin.academic.coursePerformance.length === 0 ? (
                    <p>No course performance data available.</p>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table>
                        <thead>
                          <tr>
                            <th>Course</th>
                            <th>Semester</th>
                            <th>Credit Hours</th>
                            <th>Percentage</th>
                            <th>Grade</th>
                            <th>Grade Points</th>
                            <th>Status</th>
                          </tr>
                        </thead>

                        <tbody>
                          {twin.academic.coursePerformance.map(
                            (course, index) => (
                              <tr key={`${course.course._id}-${index}`}>
                                <td>
                                  {course.course.courseCode} -{" "}
                                  {course.course.courseName}
                                </td>
                                <td>{course.semester.name}</td>
                                <td>{course.creditHours}</td>
                                <td>
                                  {course.finalPercentage !== null
                                    ? `${course.finalPercentage}%`
                                    : "Pending"}
                                </td>
                                <td>{course.grade ?? "—"}</td>
                                <td>{course.gradePoints ?? "—"}</td>
                                <td>
                                  <Badge
                                    tone={
                                      course.status === "COMPLETED"
                                        ? "low"
                                        : "high"
                                    }
                                  >
                                    {course.status}
                                  </Badge>
                                </td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                <section className="card panel">
                  <div className="panel-title">
                    <div>
                      <h3>Current course performance</h3>
                      <p>Courses in which this student is actively enrolled</p>
                    </div>
                  </div>

                  {twin.currentCourses.length === 0 ? (
                    <p>No active course enrollments found.</p>
                  ) : (
                    <div className="course-grid">
                      {twin.currentCourses.map((enrollment) => (
                        <div className="course-tile" key={enrollment._id}>
                          <div>
                            <span>
                              {typeof enrollment.course === "string"
                                ? "Course"
                                : (enrollment.course?.courseCode ?? "Course")}
                            </span>

                            <Badge tone="blue">Active</Badge>
                          </div>

                          <h4>
                            {typeof enrollment.course === "string"
                              ? "Course details unavailable"
                              : (enrollment.course?.courseName ??
                                "Unknown course")}
                          </h4>

                          <small>
                            {typeof enrollment.semester === "string"
                              ? "Semester unavailable"
                              : `${enrollment.semester?.name ?? ""} ${enrollment.semester?.academicYear ?? ""}`}
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="card panel">
                  <h3>Attendance summary</h3>

                  <div className="details compact">
                    <p>
                      <span>Present</span>
                      <b>{twin.attendance.present}</b>
                    </p>
                    <p>
                      <span>Absent</span>
                      <b>{twin.attendance.absent}</b>
                    </p>
                    <p>
                      <span>Late</span>
                      <b>{twin.attendance.late}</b>
                    </p>
                    <p>
                      <span>Excused</span>
                      <b>{twin.attendance.excused}</b>
                    </p>
                  </div>
                </section>

                <section className="card panel">
                  <h3>Published examination results</h3>

                  {twin.examinations.publishedResults.length === 0 ? (
                    <p>No published examination results found.</p>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table>
                        <thead>
                          <tr>
                            <th>Examination</th>
                            <th>Marks</th>
                            <th>Percentage</th>
                            <th>Grade</th>
                            <th>Result</th>
                          </tr>
                        </thead>

                        <tbody>
                          {twin.examinations.publishedResults.map(
                            (result, index) => (
                              <tr key={`${result.examination._id}-${index}`}>
                                <td>{result.examination.title}</td>
                                <td>
                                  {result.marks} / {result.maxMarks}
                                </td>
                                <td>{result.percentage}%</td>
                                <td>{result.grade ?? "N/A"}</td>
                                <td>
                                  <Badge tone={result.passed ? "low" : "high"}>
                                    {result.passed ? "Pass" : "Fail"}
                                  </Badge>
                                </td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="card panel">
                  <h3>Academic risk indicators</h3>
                  <p>{twin.risk.method}</p>

                  {twin.risk.indicators.length === 0 ? (
                    <p>
                      {twin.risk.level === "INSUFFICIENT_DATA"
                        ? "Not enough attendance or examination data to assess risk."
                        : "No risk indicators detected in the available records."}
                    </p>
                  ) : (
                    twin.risk.indicators.map((indicator, index) => (
                      <div
                        key={`${indicator.type}-${index}`}
                        style={{ padding: "10px 0" }}
                      >
                        <b>{indicator.type.replaceAll("_", " ")}</b>
                        <p>{indicator.reason}</p>
                      </div>
                    ))
                  )}
                </section>
              </>
            )
          )}
        </>
      )}
    </>
  );
}
