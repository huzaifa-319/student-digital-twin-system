import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Metric } from "../components/ui/Metric";
import { PageHead } from "../components/ui/PageHead";
import {
  createBulkExaminationResults,
  createExamination,
  deleteExamination,
  getCourses,
  getEnrollments,
  getExaminationStatistics,
  getExaminations,
  getPublishedExaminationResults,
  getSemesters,
  publishExamination,
  updateExamination,
  updateExaminationResult,
  type ApiCourse,
  type ApiEnrollment,
  type ApiExamination,
  type ApiSemester,
  type ExaminationInput,
  type ExaminationStatistics,
} from "../services/api";

type ExamForm = {
  courseId: string;
  semesterId: string;
  title: string;
  examDate: string;
  maxMarks: string;
  passingMarks: string;
  assessmentCategory:
    | "Assignment"
    | "Quiz"
    | "Midterm"
    | "Final"
    | "Project"
    | "Lab"
    | "Other";
  weightPercentage: string;
};

type MarkEntry = {
  studentId: string;
  marks: string;
  grade: string;
  resultId?: string;
};

const emptyForm: ExamForm = {
  courseId: "",
  semesterId: "",
  title: "",
  examDate: "",
  maxMarks: "100",
  passingMarks: "50",
  assessmentCategory: "Other",
  weightPercentage: "",
};
function idOf(value: { _id: string } | string | null | undefined): string {
  return typeof value === "string" ? value : (value?._id ?? "");
}

function nameOfCourse(value: ApiCourse | string | null | undefined): string {
  if (!value) return "Course unavailable";

  return typeof value === "string"
    ? value
    : `${value.courseCode} · ${value.courseName}`;
}
function nameOfSemester(value: ApiSemester | string): string {
  return typeof value === "string"
    ? value
    : `${value.name} · ${value.academicYear}`;
}

function formatDate(value: string): string {
  if (!value) return "—";

  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function gradeFor(
  marks: number,
  maxMarks: number,
  passingMarks: number,
): string {
  const percentage = maxMarks > 0 ? (marks / maxMarks) * 100 : 0;

  if (marks < passingMarks) return "F";
  if (percentage >= 90) return "A+";
  if (percentage >= 85) return "A";
  if (percentage >= 80) return "A-";
  if (percentage >= 75) return "B+";
  if (percentage >= 70) return "B";
  if (percentage >= 65) return "B-";
  if (percentage >= 60) return "C+";
  if (percentage >= 55) return "C";
  if (percentage >= 50) return "D";

  return "F";
}

export function ExaminationsPage() {
  const [exams, setExams] = useState<ApiExamination[]>([]);
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [semesters, setSemesters] = useState<ApiSemester[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [courseFilter, setCourseFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ApiExamination | null>(null);

  const [form, setForm] = useState<ExamForm>(emptyForm);

  const [selectedExamId, setSelectedExamId] = useState("");
  const [enrollments, setEnrollments] = useState<ApiEnrollment[]>([]);
  const [marks, setMarks] = useState<MarkEntry[]>([]);

  const [resultsLoading, setResultsLoading] = useState(false);
  const [statistics, setStatistics] = useState<ExaminationStatistics | null>(
    null,
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [examResponse, courseResponse, semesterResponse] =
        await Promise.all([getExaminations(), getCourses(), getSemesters()]);

      setExams(examResponse.data);
      setCourses(courseResponse.data);
      setSemesters(semesterResponse.data);

      setSelectedExamId((current) =>
        current && examResponse.data.some((exam) => exam._id === current)
          ? current
          : (examResponse.data[0]?._id ?? ""),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load examinations.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedExam =
    exams.find((exam) => exam._id === selectedExamId) ?? null;

  const loadExamWorkspace = useCallback(async (exam: ApiExamination) => {
    setResultsLoading(true);
    setError("");

    try {
      const enrollmentResponse = await getEnrollments();

      const activeEnrollments = enrollmentResponse.data.filter(
        (item) =>
          idOf(item.course) === idOf(exam.course) &&
          idOf(item.semester) === idOf(exam.semester) &&
          (item.status === "Active" || item.status === "Completed"),
      );

      setEnrollments(activeEnrollments);

      let existing = new Map();

      // Published results can be retrieved from the backend.
      if (exam.published) {
        const resultResponse = await getPublishedExaminationResults(exam._id);

        existing = new Map(
          resultResponse.data.map((result) => [idOf(result.student), result]),
        );
      }

      setMarks(
        activeEnrollments.flatMap((enrollment) => {
          const student = enrollment.student;

          if (!student || typeof student === "string") return [];

          const result = existing.get(student._id);

          return [
            {
              studentId: student._id,
              marks: result ? String(result.marks) : "",
              grade: result?.grade ?? "",
              resultId: result?._id,
            },
          ];
        }),
      );

      if (exam.published) {
        const stats = await getExaminationStatistics(exam._id);
        setStatistics(stats.data);
      } else {
        setStatistics(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load examination students and marks.",
      );

      setEnrollments([]);
      setMarks([]);
      setStatistics(null);
    } finally {
      setResultsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedExam) {
      void loadExamWorkspace(selectedExam);
    } else {
      setEnrollments([]);
      setMarks([]);
      setStatistics(null);
    }
  }, [
    selectedExamId,
    selectedExam?._id,
    selectedExam?.published,
    loadExamWorkspace,
  ]);

  const visibleExams = useMemo(
    () =>
      exams.filter(
        (exam) => !courseFilter || idOf(exam.course) === courseFilter,
      ),
    [exams, courseFilter],
  );

  const publishedCount = exams.filter((exam) => exam.published).length;
  const pendingCount = exams.filter((exam) => !exam.published).length;

  const passRateLabel =
    statistics?.passRate == null ? "—" : `${statistics.passRate}%`;

  const openCreate = () => {
    setEditing(null);

    setForm({
      ...emptyForm,
      courseId: courses[0]?._id ?? "",
      semesterId:
        semesters.find((semester) => semester.status === "Current")?._id ??
        semesters[0]?._id ??
        "",
    });

    setShowForm(true);
    setError("");
    setNotice("");
  };

  const openEdit = (exam: ApiExamination) => {
    setEditing(exam);

    setForm({
      courseId: idOf(exam.course),
      semesterId: idOf(exam.semester),
      title: exam.title,
      examDate: exam.examDate.slice(0, 10),
      maxMarks: String(exam.maxMarks),
      passingMarks: String(exam.passingMarks),
      assessmentCategory: exam.assessmentCategory ?? "Other",
      weightPercentage: String(exam.weightPercentage ?? 0),
    });

    setShowForm(true);
    setError("");
    setNotice("");
  };

  const submitExam = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const newWeight = Number(form.weightPercentage);

    const existingWeight = exams
      .filter(
        (exam) =>
          idOf(exam.course) === form.courseId &&
          idOf(exam.semester) === form.semesterId &&
          exam._id !== editing?._id,
      )
      .reduce((total, exam) => total + (exam.weightPercentage ?? 0), 0);

    if (existingWeight + newWeight > 100) {
      setError(
        `Total assessment weight cannot exceed 100%. ` +
          `Already assigned: ${existingWeight}%. ` +
          `Available: ${100 - existingWeight}%.`,
      );
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");

    const payload: ExaminationInput = {
      courseId: form.courseId,
      semesterId: form.semesterId,
      title: form.title.trim(),
      examDate: form.examDate,
      maxMarks: Number(form.maxMarks),
      passingMarks: Number(form.passingMarks),
      assessmentCategory: form.assessmentCategory,
      weightPercentage: Number(form.weightPercentage),
    };
    try {
      if (editing) {
        await updateExamination(editing._id, payload);
        setNotice("Examination updated successfully.");
      } else {
        const response = await createExamination(payload);

        setNotice("Examination created successfully.");
        setShowForm(false);

        await loadData();
        setSelectedExamId(response.data._id);

        return;
      }

      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save examination.",
      );
    } finally {
      setSaving(false);
    }
  };

  const removeExam = async (exam: ApiExamination) => {
    if (
      !window.confirm(
        `Delete "${exam.title}"? Examinations with saved results cannot be deleted.`,
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await deleteExamination(exam._id);

      setNotice("Examination deleted successfully.");

      if (selectedExamId === exam._id) {
        setSelectedExamId("");
      }

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete examination.",
      );
    } finally {
      setSaving(false);
    }
  };

  const changeMark = (studentId: string, value: string) => {
    const numeric = value === "" ? "" : String(Math.max(0, Number(value)));

    setMarks((current) =>
      current.map((item) =>
        item.studentId === studentId
          ? {
              ...item,
              marks: numeric,
              grade:
                numeric !== "" && selectedExam
                  ? gradeFor(
                      Number(numeric),
                      selectedExam.maxMarks,
                      selectedExam.passingMarks,
                    )
                  : "",
            }
          : item,
      ),
    );
  };

  const saveMarks = async () => {
    if (!selectedExam) return;

    const completed = marks.filter((item) => item.marks.trim() !== "");

    if (!completed.length) {
      setError("Enter marks for at least one enrolled student.");
      return;
    }

    const invalid = completed.find(
      (item) =>
        !Number.isFinite(Number(item.marks)) ||
        Number(item.marks) < 0 ||
        Number(item.marks) > selectedExam.maxMarks,
    );

    if (invalid) {
      setError(`Marks must be between 0 and ${selectedExam.maxMarks}.`);
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const newEntries = completed.filter((item) => !item.resultId);
      const existingEntries = completed.filter((item) => item.resultId);

      if (newEntries.length) {
        await createBulkExaminationResults(
          selectedExam._id,
          newEntries.map((item) => ({
            studentId: item.studentId,
            marks: Number(item.marks),
            grade: gradeFor(
              Number(item.marks),
              selectedExam.maxMarks,
              selectedExam.passingMarks,
            ),
          })),
        );
      }

      for (const item of existingEntries) {
        await updateExaminationResult(item.resultId!, {
          marks: Number(item.marks),
          grade: gradeFor(
            Number(item.marks),
            selectedExam.maxMarks,
            selectedExam.passingMarks,
          ),
        });
      }

      setNotice("Student marks saved successfully.");
      await loadExamWorkspace(selectedExam);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save student marks.",
      );
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!selectedExam) return;

    if (
      !window.confirm(
        "Publish this examination? Marks cannot be changed after publication.",
      )
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await publishExamination(selectedExam._id);

      setNotice("Examination results published successfully.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to publish results.",
      );
    } finally {
      setSaving(false);
    }
  };

  const exportResults = () => {
    if (!selectedExam) {
      setError("Select an examination before exporting results.");
      return;
    }

    const rows = [["Student", "Student ID", "Marks", "Maximum Marks", "Grade"]];

    marks.forEach((item) => {
      const enrollment = enrollments.find(
        (entry) =>
          typeof entry.student !== "string" &&
          entry.student?._id === item.studentId,
      );

      const student =
        enrollment && typeof enrollment.student !== "string"
          ? enrollment.student
          : null;

      rows.push([
        student?.name ?? "",
        student?.studentId ?? "",
        item.marks,
        String(selectedExam.maxMarks),
        item.grade,
      ]);
    });

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");

    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    );

    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${selectedExam.title.replace(/[^a-z0-9]+/gi, "-")}-results.csv`;
    anchor.click();

    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHead
        title="Examinations & Results"
        sub="Manage assessments, marks, grades, and result publishing."
      >
        <Button icon="download" secondary onClick={exportResults}>
          Export results
        </Button>

        <Button icon="plus" onClick={openCreate}>
          Create examination
        </Button>
      </PageHead>

      {error && (
        <div
          role="alert"
          className="card"
          style={{
            padding: 12,
            marginBottom: 16,
            color: "#b42318",
            borderColor: "#fda29b",
          }}
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="card"
          style={{
            padding: 12,
            marginBottom: 16,
            color: "#067647",
          }}
        >
          {notice}
        </div>
      )}

      <div className="metrics-grid three">
        <Metric
          label="Total examinations"
          value={loading ? "…" : String(exams.length)}
          change="Saved in database"
          icon="calendar"
          tone="blue"
        />

        <Metric
          label="Results pending"
          value={loading ? "…" : String(pendingCount)}
          change="Not yet published"
          icon="clock"
          tone="orange"
        />

        <Metric
          label="Published"
          value={loading ? "…" : String(publishedCount)}
          change={
            passRateLabel === "—"
              ? "Select a published exam for pass rate"
              : `Selected exam pass rate: ${passRateLabel}`
          }
          icon="award"
          tone="green"
        />
      </div>

      <div className="card table-card">
        <div className="table-toolbar" style={{ gap: 12, flexWrap: "wrap" }}>
          <div>
            <h3>Examinations</h3>
            <p>Live records loaded from MongoDB</p>
          </div>

          <select
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
            aria-label="Filter by course"
          >
            <option value="">All courses</option>

            {courses.map((course) => (
              <option key={course._id} value={course._id}>
                {course.courseCode} · {course.courseName}
              </option>
            ))}
          </select>

          <Button secondary onClick={() => void loadData()}>
            Refresh
          </Button>
        </div>

        {loading ? (
          <p style={{ padding: 16 }}>Loading examinations…</p>
        ) : visibleExams.length === 0 ? (
          <p style={{ padding: 16 }}>
            No examinations found. Create your first examination to get started.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Assessment</th>
                  <th>Course</th>
                  <th>Semester</th>
                  <th>Date</th>
                  <th>Marks</th>
                  <th>Results</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {visibleExams.map((exam) => (
                  <tr
                    key={exam._id}
                    style={{
                      background:
                        selectedExamId === exam._id
                          ? "rgba(59,130,246,.06)"
                          : undefined,
                    }}
                  >
                    <td>
                      <button
                        type="button"
                        onClick={() => setSelectedExamId(exam._id)}
                        style={{
                          border: 0,
                          padding: 0,
                          background: "none",
                          color: "inherit",
                          font: "inherit",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {exam.title}
                      </button>
                    </td>

                    <td>
                      <Badge tone="blue">{nameOfCourse(exam.course)}</Badge>
                    </td>

                    <td>{nameOfSemester(exam.semester)}</td>
                    <td>{formatDate(exam.examDate)}</td>
                    <td>
                      {exam.passingMarks} / {exam.maxMarks} pass
                    </td>

                    <td>
                      <Badge tone={exam.published ? "low" : "medium"}>
                        {exam.published ? "Published" : "Draft"}
                      </Badge>
                    </td>

                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setSelectedExamId(exam._id);

                            document
                              .getElementById("marks-results-section")
                              ?.scrollIntoView({
                                behavior: "smooth",
                                block: "start",
                              });
                          }}
                        >
                          Marks
                        </button>
                        {!exam.published && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => openEdit(exam)}
                          >
                            Edit
                          </button>
                        )}

                        {!exam.published && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => void removeExam(exam)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedExam && (
        <div
          id="marks-results-section"
          className="card table-card"
          style={{ marginTop: 20, scrollMarginTop: "100px" }}
        >
          <div className="table-toolbar" style={{ flexWrap: "wrap", gap: 12 }}>
            <div>
              <h3>Marks & results: {selectedExam.title}</h3>
              <p>
                {nameOfCourse(selectedExam.course)} ·{" "}
                {formatDate(selectedExam.examDate)} · {selectedExam.maxMarks}{" "}
                maximum marks
              </p>
            </div>

            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              {!selectedExam.published && (
                <Button secondary onClick={() => void saveMarks()}>
                  {saving ? "Saving…" : "Save marks"}
                </Button>
              )}

              {!selectedExam.published && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => void publish()}
                  disabled={saving}
                >
                  Publish results
                </button>
              )}

              {selectedExam.published && (
                <Badge tone="low">Published and locked</Badge>
              )}
            </div>
          </div>

          {selectedExam.published && statistics && (
            <div className="metrics-grid three" style={{ padding: 16 }}>
              <Metric
                label="Average marks"
                value={
                  statistics.averageMarks == null
                    ? "—"
                    : `${statistics.averageMarks} / ${selectedExam.maxMarks}`
                }
                change={`${statistics.count} results`}
                icon="chart"
                tone="blue"
              />

              <Metric
                label="Highest mark"
                value={
                  statistics.highestMarks == null
                    ? "—"
                    : String(statistics.highestMarks)
                }
                change="Published results"
                icon="trend"
                tone="green"
              />

              <Metric
                label="Pass rate"
                value={
                  statistics.passRate == null ? "—" : `${statistics.passRate}%`
                }
                change={`${statistics.failRate ?? 0}% fail rate`}
                icon="award"
                tone="green"
              />
            </div>
          )}

          {resultsLoading ? (
            <p style={{ padding: 16 }}>
              Loading enrolled students and saved marks…
            </p>
          ) : enrollments.length === 0 ? (
            <p style={{ padding: 16 }}>
              No active or completed enrollments were found for this
              examination's course and semester.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Student ID</th>
                    <th>Marks</th>
                    <th>Grade</th>
                    <th>Result</th>
                  </tr>
                </thead>

                <tbody>
                  {marks.map((item) => {
                    const enrollment = enrollments.find(
                      (entry) =>
                        typeof entry.student !== "string" &&
                        entry.student?._id === item.studentId,
                    );

                    const student =
                      enrollment && typeof enrollment.student !== "string"
                        ? enrollment.student
                        : null;

                    const numericMarks =
                      item.marks === "" ? null : Number(item.marks);

                    const passed =
                      numericMarks !== null &&
                      numericMarks >= selectedExam.passingMarks;

                    return (
                      <tr key={item.studentId}>
                        <td>
                          <b>{student?.name ?? "Unknown student"}</b>
                        </td>

                        <td>{student?.studentId ?? "—"}</td>

                        <td>
                          <input
                            aria-label={`Marks for ${student?.name ?? "student"}`}
                            type="number"
                            min="0"
                            max={selectedExam.maxMarks}
                            step="0.01"
                            value={item.marks}
                            disabled={selectedExam.published}
                            placeholder="Enter marks"
                            onChange={(event) =>
                              changeMark(item.studentId, event.target.value)
                            }
                            style={{ width: 120, padding: 8 }}
                          />
                        </td>

                        <td>
                          {item.marks === ""
                            ? "—"
                            : gradeFor(
                                Number(item.marks),
                                selectedExam.maxMarks,
                                selectedExam.passingMarks,
                              )}
                        </td>

                        <td>
                          {numericMarks === null ? (
                            "Not graded"
                          ) : (
                            <Badge tone={passed ? "low" : "high"}>
                              {passed ? "Pass" : "Fail"}
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <p
            style={{
              padding: "8px 16px",
              color: "var(--muted, #667085)",
              fontSize: 12,
            }}
          >
            Grades are calculated in the interface from marks and the
            examination's passing threshold. The backend stores the resulting
            grade with each result.
          </p>
        </div>
      )}

      {showForm && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowForm(false);
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(16,24,40,.45)",
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
        >
          <form
            onSubmit={submitExam}
            className="card"
            style={{
              width: "min(560px, 100%)",
              padding: 24,
              display: "grid",
              gap: 14,
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div>
              <h2 style={{ margin: 0 }}>
                {editing ? "Edit examination" : "Create examination"}
              </h2>

              <p style={{ marginBottom: 0 }}>
                Enter the assessment details. The date must be within the
                selected semester.
              </p>
            </div>

            <label>
              Course
              <select
                required
                value={form.courseId}
                onChange={(event) =>
                  setForm({ ...form, courseId: event.target.value })
                }
              >
                <option value="">Select course</option>

                {courses.map((course) => (
                  <option key={course._id} value={course._id}>
                    {course.courseCode} · {course.courseName}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Semester
              <select
                required
                value={form.semesterId}
                onChange={(event) =>
                  setForm({ ...form, semesterId: event.target.value })
                }
              >
                <option value="">Select semester</option>

                {semesters.map((semester) => (
                  <option key={semester._id} value={semester._id}>
                    {semester.name} · {semester.academicYear}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Examination title
              <input
                required
                maxLength={120}
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
                placeholder="e.g. Midterm Examination"
              />
            </label>

            <label>
              Examination date
              <input
                required
                type="date"
                value={form.examDate}
                onChange={(event) =>
                  setForm({ ...form, examDate: event.target.value })
                }
              />
            </label>
            <label>
              Assessment Category
              <select
                required
                value={form.assessmentCategory}
                onChange={(event) =>
                  setForm({
                    ...form,
                    assessmentCategory: event.target
                      .value as ExamForm["assessmentCategory"],
                  })
                }
              >
                <option value="Assignment">Assignment</option>
                <option value="Quiz">Quiz</option>
                <option value="Midterm">Midterm</option>
                <option value="Final">Final</option>
                <option value="Project">Project</option>
                <option value="Lab">Lab</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <label>
              Weight Percentage (%)
              <input
                required
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.weightPercentage}
                onChange={(event) =>
                  setForm({ ...form, weightPercentage: event.target.value })
                }
                placeholder="e.g. 20"
              />
            </label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              <label>
                Maximum marks
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.maxMarks}
                  onChange={(event) =>
                    setForm({ ...form, maxMarks: event.target.value })
                  }
                />
              </label>

              <label>
                Passing marks
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.passingMarks}
                  onChange={(event) =>
                    setForm({ ...form, passingMarks: event.target.value })
                  }
                />
              </label>
            </div>

            {Number(form.passingMarks) > Number(form.maxMarks) && (
              <p role="alert" style={{ color: "#b42318", margin: 0 }}>
                Passing marks cannot exceed maximum marks.
              </p>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
              }}
            >
              <Button secondary onClick={() => setShowForm(false)}>
                Cancel
              </Button>

              <button
                className="btn"
                type="submit"
                disabled={
                  saving ||
                  !form.courseId ||
                  !form.semesterId ||
                  Number(form.passingMarks) > Number(form.maxMarks)
                }
              >
                {saving
                  ? "Saving…"
                  : editing
                    ? "Save changes"
                    : "Create examination"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
