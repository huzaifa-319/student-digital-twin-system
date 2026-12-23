import { useCallback, useEffect, useRef, useState, type SubmitEvent } from "react";
import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { PageHead } from "../components/ui/PageHead";
import {
  createEnrollment,
  createSemester,
  deleteSemester,
  getCourses,
  getCurrentSemester,
  getEnrollments,
  getSemesters,
  getStudents,
  updateEnrollment,
  updateSemester,
  withdrawEnrollment,
  type ApiCourse,
  type ApiEnrollment,
  type ApiSemester,
  type EnrollmentInput,
  type EnrollmentStatus,
  type EnrollmentStudentReference,
  type SemesterInput,
  type Student as ApiStudent,
} from "../services/api";

type SemesterStatus = ApiSemester["status"];
type SemesterFormValidation =
  | { valid: true; values: SemesterInput }
  | { valid: false; error: string };

const semesterNames = ["Spring", "Summer", "Fall"] as const;
const statusTones: Record<SemesterStatus, string> = {
  Planned: "blue",
  Current: "purple",
  Completed: "low",
};
const semesterDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function formatSemesterDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : semesterDateFormatter.format(date);
}

function dateInputValue(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function validateSemesterForm(form: HTMLFormElement): SemesterFormValidation {
  const formData = new FormData(form);
  const name = String(formData.get("name") ?? "").trim();
  const academicYear = String(formData.get("academicYear") ?? "").trim();
  const startDate = String(formData.get("startDate") ?? "").trim();
  const endDate = String(formData.get("endDate") ?? "").trim();
  const enrollmentStartDate = String(formData.get("enrollmentStartDate") ?? "").trim();
  const enrollmentEndDate = String(formData.get("enrollmentEndDate") ?? "").trim();
  const status = String(formData.get("status") ?? "");

  if (
    !name ||
    !academicYear ||
    !startDate ||
    !endDate ||
    !enrollmentStartDate ||
    !enrollmentEndDate ||
    !status
  ) {
    return { valid: false, error: "Please complete all required semester fields." };
  }
  if (!semesterNames.some((semesterName) => semesterName === name)) {
    return { valid: false, error: "Select Spring, Summer, or Fall as the semester name." };
  }
  if (
    !isValidDateInput(startDate) ||
    !isValidDateInput(endDate) ||
    !isValidDateInput(enrollmentStartDate) ||
    !isValidDateInput(enrollmentEndDate)
  ) {
    return { valid: false, error: "Enter valid dates for all semester and enrollment fields." };
  }
  if (endDate <= startDate) {
    return { valid: false, error: "End date must be after the start date." };
  }
  if (enrollmentEndDate < enrollmentStartDate) {
    return {
      valid: false,
      error: "Enrollment end date cannot be before enrollment start date.",
    };
  }
  if (
    enrollmentStartDate < startDate ||
    enrollmentStartDate > endDate ||
    enrollmentEndDate < startDate ||
    enrollmentEndDate > endDate
  ) {
    return {
      valid: false,
      error: "Enrollment dates must fall within the semester period.",
    };
  }
  if (status !== "Planned" && status !== "Current" && status !== "Completed") {
    return { valid: false, error: "Select a valid semester status." };
  }

  return {
    valid: true,
    values: {
      name,
      academicYear,
      startDate,
      endDate,
      enrollmentStartDate,
      enrollmentEndDate,
      status,
    },
  };
}

type EnrollmentFormValidation =
  | { valid: true; values: EnrollmentInput }
  | { valid: false; error: string };

const enrollmentStatusTones: Record<EnrollmentStatus, string> = {
  Active: "low",
  Withdrawn: "medium",
  Completed: "blue",
};
const enrollmentDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function isValidEnrollmentDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function formatEnrollmentDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : enrollmentDateFormatter.format(date);
}

function getLocalDateInputValue(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function validateEnrollmentForm(form: HTMLFormElement): EnrollmentFormValidation {
  const formData = new FormData(form);
  const studentId = String(formData.get("studentId") ?? "").trim();
  const courseId = String(formData.get("courseId") ?? "").trim();
  const semesterId = String(formData.get("semesterId") ?? "").trim();
  const enrolledAt = String(formData.get("enrolledAt") ?? "").trim();

  if (!studentId || !courseId || !semesterId || !enrolledAt) {
    return { valid: false, error: "Select a student, course, semester, and enrollment date." };
  }
  if (!isValidEnrollmentDate(enrolledAt)) {
    return { valid: false, error: "Enter a valid enrollment date." };
  }

  return {
    valid: true,
    values: { studentId, courseId, semesterId, enrolledAt },
  };
}

function getReferenceId(reference: { _id: string } | string | null): string {
  if (typeof reference === "string") return reference;
  return reference?._id ?? "";
}

function getEnrollmentStudent(enrollment: ApiEnrollment): EnrollmentStudentReference | null {
  return typeof enrollment.student === "object" && enrollment.student
    ? enrollment.student
    : null;
}

function EnrollmentPage() {
  const [enrollments, setEnrollments] = useState<ApiEnrollment[]>([]);
  const [students, setStudents] = useState<ApiStudent[]>([]);
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [semesters, setSemesters] = useState<ApiSemester[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [areOptionsLoading, setAreOptionsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modalMode, setModalMode] = useState<"create" | "status" | null>(null);
  const [editingEnrollment, setEditingEnrollment] = useState<ApiEnrollment | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [withdrawingEnrollmentId, setWithdrawingEnrollmentId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const enrollmentRequestSequence = useRef(0);
  const optionsRequestSequence = useRef(0);
  const mutationVersion = useRef(0);
  const isMounted = useRef(false);
  const submissionInProgress = useRef(false);
  const withdrawalInProgress = useRef(false);

  const loadEnrollments = useCallback(async () => {
    const sequence = ++enrollmentRequestSequence.current;
    const version = mutationVersion.current;
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await getEnrollments();
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("The enrollments API returned an unsuccessful response.");
      }
      if (
        isMounted.current &&
        enrollmentRequestSequence.current === sequence &&
        mutationVersion.current === version
      ) {
        setEnrollments(response.data);
      }
    } catch (error) {
      if (
        isMounted.current &&
        enrollmentRequestSequence.current === sequence &&
        mutationVersion.current === version
      ) {
        setLoadError(
          error instanceof Error ? error.message : "An unexpected error occurred.",
        );
      }
    } finally {
      if (isMounted.current && enrollmentRequestSequence.current === sequence) {
        setIsLoading(false);
      }
    }
  }, []);

  const loadOptions = useCallback(async () => {
    const sequence = ++optionsRequestSequence.current;
    setAreOptionsLoading(true);
    setOptionsError(null);
    const [studentsResult, coursesResult, semestersResult] = await Promise.allSettled([
      getStudents(),
      getCourses(),
      getSemesters(),
    ]);

    if (!isMounted.current || optionsRequestSequence.current !== sequence) return;

    const errors: string[] = [];
    if (
      studentsResult.status === "fulfilled" &&
      studentsResult.value.success &&
      Array.isArray(studentsResult.value.data)
    ) {
      setStudents(studentsResult.value.data);
    } else {
      errors.push(
        studentsResult.status === "rejected"
          ? studentsResult.reason instanceof Error
            ? studentsResult.reason.message
            : "Unable to load students."
          : "The students API returned an unsuccessful response.",
      );
    }

    if (
      coursesResult.status === "fulfilled" &&
      coursesResult.value.success &&
      Array.isArray(coursesResult.value.data)
    ) {
      setCourses(coursesResult.value.data);
    } else {
      errors.push(
        coursesResult.status === "rejected"
          ? coursesResult.reason instanceof Error
            ? coursesResult.reason.message
            : "Unable to load courses."
          : "The courses API returned an unsuccessful response.",
      );
    }

    if (
      semestersResult.status === "fulfilled" &&
      semestersResult.value.success &&
      Array.isArray(semestersResult.value.data)
    ) {
      setSemesters(semestersResult.value.data);
    } else {
      errors.push(
        semestersResult.status === "rejected"
          ? semestersResult.reason instanceof Error
            ? semestersResult.reason.message
            : "Unable to load semesters."
          : "The semesters API returned an unsuccessful response.",
      );
    }

    setOptionsError(errors.length ? errors.join(" ") : null);
    setAreOptionsLoading(false);
  }, []);

  useEffect(() => {
    isMounted.current = true;
    void loadEnrollments();
    void loadOptions();
    return () => {
      isMounted.current = false;
      enrollmentRequestSequence.current += 1;
      optionsRequestSequence.current += 1;
    };
  }, [loadEnrollments, loadOptions]);

  const enrollmentSemesters = new Map<string, { _id: string; name: string; academicYear: string }>();
  const enrollmentCourses = new Map<string, { _id: string; courseCode: string; courseName: string }>();
  for (const enrollment of enrollments) {
    if (typeof enrollment.semester === "object" && enrollment.semester) {
      enrollmentSemesters.set(enrollment.semester._id, enrollment.semester);
    }
    if (typeof enrollment.course === "object" && enrollment.course) {
      enrollmentCourses.set(enrollment.course._id, enrollment.course);
    }
  }

  const filteredEnrollments = enrollments.filter((enrollment) => {
    const student = getEnrollmentStudent(enrollment);
    const course =
      typeof enrollment.course === "object" && enrollment.course
        ? enrollment.course
        : null;
    const searchText = [
      student?.name ?? "",
      student?.studentId ?? "",
      course?.courseCode ?? "",
      course?.courseName ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return (
      searchText.includes(query.trim().toLowerCase()) &&
      (semesterFilter === "all" ||
        getReferenceId(enrollment.semester) === semesterFilter) &&
      (courseFilter === "all" || getReferenceId(enrollment.course) === courseFilter) &&
      (statusFilter === "all" || enrollment.status === statusFilter)
    );
  });

  const activeCount = enrollments.filter((enrollment) => enrollment.status === "Active").length;
  const withdrawnCount = enrollments.filter(
    (enrollment) => enrollment.status === "Withdrawn",
  ).length;
  const completedCount = enrollments.filter(
    (enrollment) => enrollment.status === "Completed",
  ).length;
  const canShowStats = !isLoading && !(loadError && enrollments.length === 0);

  const openCreateModal = () => {
    setEditingEnrollment(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setModalMode("create");
  };

  const openStatusModal = (enrollment: ApiEnrollment) => {
    setEditingEnrollment(enrollment);
    setErrorMessage(null);
    setSuccessMessage(null);
    setModalMode("status");
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setModalMode(null);
    setEditingEnrollment(null);
    setErrorMessage(null);
  };

  const saveNewEnrollment = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submissionInProgress.current || withdrawalInProgress.current) return;

    const validation = validateEnrollmentForm(event.currentTarget);
    if (validation.valid === false) {
      setErrorMessage(validation.error);
      setSuccessMessage(null);
      return;
    }

    submissionInProgress.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await createEnrollment(validation.values);
      if (!response || !response.success || !response.data) {
        throw new Error(response?.message || "The enrollment creation was unsuccessful.");
      }
      mutationVersion.current += 1;
      if (isMounted.current) {
        setModalMode(null);
        setEditingEnrollment(null);
        setSuccessMessage(response.message || "Student enrolled successfully.");
        void loadEnrollments();
      }
    } catch (error) {
      if (isMounted.current) {
        setErrorMessage(
          error instanceof Error
            ? `Unable to create enrollment: ${error.message}`
            : "Unable to create enrollment.",
        );
      }
    } finally {
      submissionInProgress.current = false;
      if (isMounted.current) setIsSubmitting(false);
    }
  };

  const saveEnrollmentStatus = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submissionInProgress.current || withdrawalInProgress.current) return;
    if (!editingEnrollment) {
      setErrorMessage("Select an enrollment to update.");
      return;
    }

    const status = String(new FormData(event.currentTarget).get("status") ?? "");
    if (status !== "Active" && status !== "Withdrawn" && status !== "Completed") {
      setErrorMessage("Select a valid enrollment status.");
      return;
    }

    submissionInProgress.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await updateEnrollment(editingEnrollment._id, status);
      if (!response || !response.success || !response.data) {
        throw new Error(response?.message || "The enrollment update was unsuccessful.");
      }
      mutationVersion.current += 1;
      if (isMounted.current) {
        setEnrollments((currentEnrollments) =>
          currentEnrollments.map((enrollment) =>
            enrollment._id === editingEnrollment._id
              ? { ...enrollment, status: response.data.status }
              : enrollment,
          ),
        );
        setModalMode(null);
        setEditingEnrollment(null);
        setSuccessMessage(response.message || "Enrollment updated successfully.");
      }
    } catch (error) {
      if (isMounted.current) {
        setErrorMessage(
          error instanceof Error
            ? `Unable to update enrollment: ${error.message}`
            : "Unable to update enrollment.",
        );
      }
    } finally {
      submissionInProgress.current = false;
      if (isMounted.current) setIsSubmitting(false);
    }
  };

  const withdrawEnrollmentRecord = async (enrollment: ApiEnrollment) => {
    if (
      withdrawalInProgress.current ||
      submissionInProgress.current ||
      enrollment.status !== "Active"
    ) {
      return;
    }
    const student = getEnrollmentStudent(enrollment);
    if (
      !window.confirm(
        `Withdraw ${student?.name ?? "this student"} from this course? The enrollment record will be kept as history.`,
      )
    ) {
      return;
    }

    withdrawalInProgress.current = true;
    setWithdrawingEnrollmentId(enrollment._id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await withdrawEnrollment(enrollment._id);
      if (!response || !response.success || !response.data) {
        throw new Error(response?.message || "The enrollment withdrawal was unsuccessful.");
      }
      mutationVersion.current += 1;
      if (isMounted.current) {
        setEnrollments((currentEnrollments) =>
          currentEnrollments.map((currentEnrollment) =>
            currentEnrollment._id === enrollment._id
              ? { ...currentEnrollment, status: response.data.status }
              : currentEnrollment,
          ),
        );
        setSuccessMessage(response.message || "Enrollment withdrawn successfully.");
      }
    } catch (error) {
      if (isMounted.current) {
        setErrorMessage(
          error instanceof Error
            ? `Unable to withdraw enrollment: ${error.message}`
            : "Unable to withdraw enrollment.",
        );
      }
    } finally {
      withdrawalInProgress.current = false;
      if (isMounted.current) setWithdrawingEnrollmentId(null);
    }
  };

  return (
    <>
      <PageHead
        title="Course Enrollment"
        sub="Review and manage student course registrations."
      >
        <Button icon="plus" onClick={openCreateModal}>
          New enrollment
        </Button>
      </PageHead>

      {successMessage && <p role="status">{successMessage}</p>}
      {!modalMode && errorMessage && <p role="alert">{errorMessage}</p>}
      {optionsError && (
        <div className="enrollment-error" role="alert">
          <span>Unable to load enrollment form choices: {optionsError}</span>
          <Button secondary onClick={() => void loadOptions()}>
            Retry
          </Button>
        </div>
      )}
      {loadError && (
        <div className="enrollment-error" role="alert">
          <span>Unable to load enrollments: {loadError}</span>
          <Button secondary onClick={() => void loadEnrollments()}>
            Retry
          </Button>
        </div>
      )}

      <div className="stats-strip card">
        <div>
          <small>Total enrollments</small>
          <b>{canShowStats ? enrollments.length : "—"}</b>
        </div>
        <div>
          <small>Active</small>
          <b>{canShowStats ? activeCount : "—"}</b>
        </div>
        <div>
          <small>Withdrawn</small>
          <b>{canShowStats ? withdrawnCount : "—"}</b>
        </div>
        <div>
          <small>Completed</small>
          <b>{canShowStats ? completedCount : "—"}</b>
        </div>
      </div>

      <div className="card table-card">
        <div className="table-toolbar enrollment-toolbar">
          <div className="search-field">
            <Icon name="search" size={17} />
            <input
              aria-label="Search enrollments"
              placeholder="Search student or course..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select
            aria-label="Filter by semester"
            value={semesterFilter}
            onChange={(event) => setSemesterFilter(event.target.value)}
          >
            <option value="all">All semesters</option>
            {[...enrollmentSemesters.values()].map((semester) => (
              <option key={semester._id} value={semester._id}>
                {semester.name} {semester.academicYear}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(event) => setCourseFilter(event.target.value)}
          >
            <option value="all">All courses</option>
            {[...enrollmentCourses.values()].map((course) => (
              <option key={course._id} value={course._id}>
                {course.courseCode} · {course.courseName}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by enrollment status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="Active">Active</option>
            <option value="Withdrawn">Withdrawn</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Course</th>
                <th>Semester</th>
                <th>Enrolled on</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && enrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="enrollment-table-message" role="status">
                    Loading enrollments...
                  </td>
                </tr>
              ) : loadError && enrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="enrollment-table-message">
                    Enrollment records are unavailable until the request succeeds.
                  </td>
                </tr>
              ) : filteredEnrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="enrollment-table-message">
                    {enrollments.length === 0
                      ? "No enrollment records found."
                      : "No enrollments match your search and filters."}
                  </td>
                </tr>
              ) : (
                filteredEnrollments.map((enrollment) => {
                  const student = getEnrollmentStudent(enrollment);
                  const course =
                    typeof enrollment.course === "object" && enrollment.course
                      ? enrollment.course
                      : null;
                  const semester =
                    typeof enrollment.semester === "object" && enrollment.semester
                      ? enrollment.semester
                      : null;
                  const initials =
                    student?.name
                      .split(/\s+/)
                      .map((part) => part[0] ?? "")
                      .join("")
                      .slice(0, 2)
                      .toUpperCase() || "ST";

                  return (
                    <tr key={enrollment._id}>
                      <td>
                        <div className="person">
                          <Avatar initials={initials} color="#2563eb" small />
                          <div>
                            <b>{student?.name ?? "Student unavailable"}</b>
                            <small>{student?.studentId ?? "ID unavailable"}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="enrollment-course">
                          <b>{course?.courseCode ?? "Course unavailable"}</b>
                          <small>{course?.courseName ?? ""}</small>
                        </div>
                      </td>
                      <td>
                        {semester
                          ? `${semester.name} ${semester.academicYear}`
                          : "Semester unavailable"}
                      </td>
                      <td>{formatEnrollmentDate(enrollment.enrolledAt)}</td>
                      <td>
                        <Badge tone={enrollmentStatusTones[enrollment.status]}>
                          {enrollment.status}
                        </Badge>
                      </td>
                      <td>
                        <div className="action-icons">
                          <button
                            type="button"
                            aria-label={`Update status for ${student?.name ?? "enrollment"}`}
                            onClick={() => openStatusModal(enrollment)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Withdraw enrollment for ${student?.name ?? "student"}`}
                            title={
                              enrollment.status === "Active"
                                ? "Withdraw enrollment"
                                : "Only active enrollments can be withdrawn"
                            }
                            disabled={
                              enrollment.status !== "Active" ||
                              withdrawingEnrollmentId === enrollment._id
                            }
                            onClick={() => void withdrawEnrollmentRecord(enrollment)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalMode && (
        <div className="modal-backdrop">
          <form
            className="modal enrollment-modal"
            noValidate
            onSubmit={modalMode === "create" ? saveNewEnrollment : saveEnrollmentStatus}
            role="dialog"
            aria-modal="true"
            aria-labelledby="enrollment-modal-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="enrollment-modal-title">
                  {modalMode === "create" ? "New enrollment" : "Update enrollment status"}
                </h2>
                <p>
                  {modalMode === "create"
                    ? "Select actual student, course, and semester records."
                    : "Change the status of this enrollment record."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close enrollment form"
                onClick={closeModal}
                disabled={isSubmitting}
              >
                <Icon name="x" />
              </button>
            </div>
            {errorMessage && <p role="alert">{errorMessage}</p>}
            {optionsError && modalMode === "create" && (
              <div className="enrollment-modal-error" role="alert">
                <span>Some choices could not be loaded: {optionsError}</span>
                <Button type="button" secondary onClick={() => void loadOptions()}>
                  Retry choices
                </Button>
              </div>
            )}
            {areOptionsLoading && modalMode === "create" && (
              <p role="status">Loading students, courses, and semesters...</p>
            )}
            {isSubmitting && (
              <p role="status">
                {modalMode === "create" ? "Creating enrollment..." : "Updating status..."}
              </p>
            )}
            {modalMode === "create" ? (
              <>
                <label>
                  Student
                  <select name="studentId" required defaultValue="">
                    <option value="" disabled>
                      Select a student
                    </option>
                    {students.map((student) => (
                      <option key={student._id} value={student._id}>
                        {student.name} · {student.studentId}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Course
                  <select name="courseId" required defaultValue="">
                    <option value="" disabled>
                      Select a course
                    </option>
                    {courses.map((course) => (
                      <option key={course._id} value={course._id}>
                        {course.courseCode} · {course.courseName}
                        {course.status === "Inactive" ? " (Inactive)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Semester
                  <select name="semesterId" required defaultValue="">
                    <option value="" disabled>
                      Select a semester
                    </option>
                    {semesters.map((semester) => (
                      <option key={semester._id} value={semester._id}>
                        {semester.name} · {semester.academicYear}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Enrollment date
                  <input
                    name="enrolledAt"
                    type="date"
                    required
                    defaultValue={getLocalDateInputValue()}
                  />
                </label>
              </>
            ) : (
              <label>
                Enrollment status
                <select
                  name="status"
                  required
                  defaultValue={editingEnrollment?.status ?? "Active"}
                >
                  <option value="Active">Active</option>
                  <option value="Withdrawn">Withdrawn</option>
                  <option value="Completed">Completed</option>
                </select>
              </label>
            )}
            <div className="modal-actions">
              <Button secondary type="button" onClick={closeModal}>
                Cancel
              </Button>
              <button className="btn" type="submit" disabled={isSubmitting}>
                <Icon name={modalMode === "create" ? "plus" : "edit"} size={16} />{" "}
                {isSubmitting
                  ? modalMode === "create"
                    ? "Creating..."
                    : "Saving..."
                  : modalMode === "create"
                    ? "Create enrollment"
                    : "Save status"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function SemesterManagementPage() {
  const [semesters, setSemesters] = useState<ApiSemester[]>([]);
  const [currentSemester, setCurrentSemester] = useState<ApiSemester | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCurrentLoading, setIsCurrentLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentError, setCurrentError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSemester, setEditingSemester] = useState<ApiSemester | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingSemesterId, setDeletingSemesterId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const mutationVersion = useRef(0);
  const isMounted = useRef(false);
  const submissionInProgress = useRef(false);
  const deletionInProgress = useRef(false);

  const loadSemesters = useCallback(async () => {
    const sequence = ++requestSequence.current;
    const version = mutationVersion.current;
    setIsLoading(true);
    setIsCurrentLoading(true);
    setLoadError(null);
    setCurrentError(null);

    const [semestersResult, currentResult] = await Promise.allSettled([
      getSemesters(),
      getCurrentSemester(),
    ]);

    if (
      !isMounted.current ||
      requestSequence.current !== sequence ||
      mutationVersion.current !== version
    ) {
      return;
    }

    if (
      semestersResult.status === "fulfilled" &&
      semestersResult.value.success &&
      Array.isArray(semestersResult.value.data)
    ) {
      setSemesters(semestersResult.value.data);
    } else {
      setLoadError(
        semestersResult.status === "rejected"
          ? semestersResult.reason instanceof Error
            ? semestersResult.reason.message
            : "An unexpected error occurred while loading semesters."
          : "The semesters API returned an unsuccessful response.",
      );
    }

    if (currentResult.status === "fulfilled") {
      setCurrentSemester(currentResult.value);
    } else {
      setCurrentSemester(null);
      setCurrentError(
        currentResult.reason instanceof Error
          ? currentResult.reason.message
          : "An unexpected error occurred while loading the current semester.",
      );
    }

    setIsLoading(false);
    setIsCurrentLoading(false);
  }, []);

  useEffect(() => {
    isMounted.current = true;
    void loadSemesters();
    return () => {
      isMounted.current = false;
      requestSequence.current += 1;
    };
  }, [loadSemesters]);

  const filteredSemesters = semesters.filter((semester) => {
    const searchText = `${semester.name} ${semester.academicYear} ${semester.status}`.toLowerCase();
    return (
      searchText.includes(query.trim().toLowerCase()) &&
      (statusFilter === "all" || semester.status === statusFilter)
    );
  });

  const statusCounts: Record<SemesterStatus, number> = {
    Planned: semesters.filter((semester) => semester.status === "Planned").length,
    Current: semesters.filter((semester) => semester.status === "Current").length,
    Completed: semesters.filter((semester) => semester.status === "Completed").length,
  };
  const canShowSemesterStats =
    !isLoading && !(loadError && semesters.length === 0);

  const openCreateModal = () => {
    setEditingSemester(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsModalOpen(true);
  };

  const openEditModal = (semester: ApiSemester) => {
    setEditingSemester(semester);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setIsModalOpen(false);
    setEditingSemester(null);
    setErrorMessage(null);
  };

  const saveSemester = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submissionInProgress.current) return;

    const validation = validateSemesterForm(event.currentTarget);
    if (validation.valid === false) {
      setErrorMessage(validation.error);
      setSuccessMessage(null);
      return;
    }

    const semesterBeingEdited = editingSemester;
    submissionInProgress.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = semesterBeingEdited
        ? await updateSemester(semesterBeingEdited._id, validation.values)
        : await createSemester(validation.values);

      if (!response || !response.success || !response.data) {
        throw new Error(response?.message || "The semester save was unsuccessful.");
      }

      const savedSemester = response.data;
      mutationVersion.current += 1;
      if (isMounted.current) {
        setSemesters((currentSemesters) => {
          const updatedSemesters = semesterBeingEdited
            ? currentSemesters.map((semester) =>
                semester._id === semesterBeingEdited._id ? savedSemester : semester,
              )
            : [savedSemester, ...currentSemesters];

          return savedSemester.status === "Current"
            ? updatedSemesters.map((semester) =>
                semester._id !== savedSemester._id && semester.status === "Current"
                  ? { ...semester, status: "Completed" }
                  : semester,
              )
            : updatedSemesters;
        });
        setCurrentSemester((previousCurrent) => {
          if (savedSemester.status === "Current") return savedSemester;
          if (previousCurrent?._id === semesterBeingEdited?._id) return null;
          return previousCurrent;
        });
        setIsModalOpen(false);
        setEditingSemester(null);
        setSuccessMessage(
          response.message ||
            (semesterBeingEdited
              ? "Semester updated successfully."
              : "Semester created successfully."),
        );
        void loadSemesters();
      }
    } catch (error) {
      if (isMounted.current) {
        setErrorMessage(
          error instanceof Error
            ? `Unable to ${semesterBeingEdited ? "update" : "create"} semester: ${error.message}`
            : `Unable to ${semesterBeingEdited ? "update" : "create"} semester.`,
        );
      }
    } finally {
      submissionInProgress.current = false;
      if (isMounted.current) setIsSubmitting(false);
    }
  };

  const removeSemester = async (semester: ApiSemester) => {
    if (deletionInProgress.current) return;
    if (!window.confirm(`Delete ${semester.name} ${semester.academicYear}? This action cannot be undone.`)) {
      return;
    }

    deletionInProgress.current = true;
    setDeletingSemesterId(semester._id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await deleteSemester(semester._id);
      if (!response || !response.success) {
        throw new Error(response?.message || "The semester deletion was unsuccessful.");
      }

      mutationVersion.current += 1;
      if (isMounted.current) {
        setSemesters((currentSemesters) =>
          currentSemesters.filter((currentSemesterItem) => currentSemesterItem._id !== semester._id),
        );
        setCurrentSemester((currentSemesterItem) =>
          currentSemesterItem?._id === semester._id ? null : currentSemesterItem,
        );
        setEnrollments((currentEnrollments) =>
          currentEnrollments.filter((enrollment) => {
            const semesterId = typeof enrollment.semester === "string"
              ? enrollment.semester
              : enrollment.semester?._id;
            return semesterId !== semester._id;
          }),
        );
        setSuccessMessage(response.message || "Semester deleted successfully.");
        void loadSemesters();
      }
    } catch (error) {
      if (isMounted.current) {
        setErrorMessage(
          error instanceof Error
            ? `Unable to delete semester: ${error.message}`
            : "Unable to delete semester.",
        );
      }
    } finally {
      deletionInProgress.current = false;
      if (isMounted.current) setDeletingSemesterId(null);
    }
  };

  return (
    <>
      <PageHead
        title="Semester Management"
        sub="Configure academic terms, dates, and enrollment periods."
      >
        <Button icon="plus" onClick={openCreateModal}>
          Create semester
        </Button>
      </PageHead>

      {successMessage && <p role="status">{successMessage}</p>}
      {!isModalOpen && errorMessage && <p role="alert">{errorMessage}</p>}

      <section className="semester-banner" aria-label="Current semester">
        {isCurrentLoading && !currentSemester ? (
          <div>
            <Badge tone="blue">CURRENT SEMESTER</Badge>
            <h2>Loading current semester...</h2>
          </div>
        ) : currentError ? (
          <div className="semester-current-error" role="alert">
            <div>
              <Badge tone="blue">CURRENT SEMESTER</Badge>
              <h2>Unable to load current semester</h2>
              <p>{currentError}</p>
            </div>
            <Button secondary onClick={() => void loadSemesters()}>
              Retry
            </Button>
          </div>
        ) : currentSemester ? (
          <>
            <div className="semester-banner-main">
              <Badge tone="blue">CURRENT SEMESTER</Badge>
              <h2>
                {currentSemester.name} · {currentSemester.academicYear}
              </h2>
              {isCurrentLoading && <p role="status">Refreshing semester details...</p>}
            </div>
            <div className="semester-details">
              <div>
                <small>Semester period</small>
                <span>
                  {formatSemesterDate(currentSemester.startDate)} –{" "}
                  {formatSemesterDate(currentSemester.endDate)}
                </span>
              </div>
              <div>
                <small>Enrollment period</small>
                <span>
                  {formatSemesterDate(currentSemester.enrollmentStartDate)} –{" "}
                  {formatSemesterDate(currentSemester.enrollmentEndDate)}
                </span>
              </div>
            </div>
            <Button
              secondary
              onClick={() => openEditModal(currentSemester)}
            >
              Manage semester
            </Button>
          </>
        ) : (
          <div>
            <Badge tone="blue">CURRENT SEMESTER</Badge>
            <h2>No current semester configured.</h2>
            <p>Create or update a semester and set its status to Current.</p>
          </div>
        )}
      </section>

      <div className="stats-strip card">
        <div>
          <small>Total semesters</small>
          <b>{canShowSemesterStats ? semesters.length : "—"}</b>
        </div>
        <div>
          <small>Planned</small>
          <b>{canShowSemesterStats ? statusCounts.Planned : "—"}</b>
        </div>
        <div>
          <small>Current</small>
          <b>{canShowSemesterStats ? statusCounts.Current : "—"}</b>
        </div>
        <div>
          <small>Completed</small>
          <b>{canShowSemesterStats ? statusCounts.Completed : "—"}</b>
        </div>
      </div>

      {loadError && (
        <div className="semester-load-error" role="alert">
          <span>Unable to load semesters: {loadError}</span>
          <Button secondary onClick={() => void loadSemesters()}>
            Retry
          </Button>
        </div>
      )}

      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field">
            <Icon name="search" size={17} />
            <input
              aria-label="Search semesters"
              placeholder="Search semesters..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="Planned">Planned</option>
            <option value="Current">Current</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
        <div className="semester-list">
          {isLoading && semesters.length === 0 ? (
            <p className="semester-list-message" role="status">
              Loading semesters...
            </p>
          ) : loadError && semesters.length === 0 ? (
            <p className="semester-list-message">
              Semester records are unavailable until the request succeeds.
            </p>
          ) : filteredSemesters.length === 0 ? (
            <p className="semester-list-message">
              {semesters.length === 0
                ? "No semesters have been added yet."
                : "No semesters match your search and status filter."}
            </p>
          ) : (
            filteredSemesters.map((semester) => (
              <div className="semester-record" key={semester._id}>
                <span className="semester-icon">
                  <Icon name="calendar" />
                </span>
                <div className="semester-record-name">
                  <h3>{semester.name}</h3>
                  <p>{semester.academicYear}</p>
                </div>
                <div className="semester-record-period">
                  <small>Semester</small>
                  <span>
                    {formatSemesterDate(semester.startDate)} –{" "}
                    {formatSemesterDate(semester.endDate)}
                  </span>
                </div>
                <div className="semester-record-period">
                  <small>Enrollment</small>
                  <span>
                    {formatSemesterDate(semester.enrollmentStartDate)} –{" "}
                    {formatSemesterDate(semester.enrollmentEndDate)}
                  </span>
                </div>
                <Badge tone={statusTones[semester.status]}>{semester.status}</Badge>
                <div className="action-icons">
                  <button
                    type="button"
                    aria-label={`Edit ${semester.name} ${semester.academicYear}`}
                    onClick={() => openEditModal(semester)}
                  >
                    <Icon name="edit" size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${semester.name} ${semester.academicYear}`}
                    disabled={deletingSemesterId === semester._id}
                    onClick={() => void removeSemester(semester)}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop">
          <form
            className="modal semester-modal"
            noValidate
            onSubmit={saveSemester}
            role="dialog"
            aria-modal="true"
            aria-labelledby="semester-modal-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="semester-modal-title">
                  {editingSemester ? "Edit semester" : "Create semester"}
                </h2>
                <p>
                  {editingSemester
                    ? "Update the semester details."
                    : "Add a semester and its enrollment period."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close semester form"
                onClick={closeModal}
                disabled={isSubmitting}
              >
                <Icon name="x" />
              </button>
            </div>
            {errorMessage && <p role="alert">{errorMessage}</p>}
            {isSubmitting && (
              <p role="status">
                {editingSemester ? "Saving semester..." : "Creating semester..."}
              </p>
            )}
            <div className="semester-form-grid">
              <label>
                Semester name
                <select
                  name="name"
                  required
                  defaultValue={editingSemester?.name ?? ""}
                >
                  <option value="" disabled>
                    Select a semester
                  </option>
                  {semesterNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Academic year
                <input
                  name="academicYear"
                  required
                  defaultValue={editingSemester?.academicYear ?? ""}
                  placeholder="e.g. 2026-2027"
                />
              </label>
              <label>
                Start date
                <input
                  name="startDate"
                  type="date"
                  required
                  defaultValue={
                    editingSemester ? dateInputValue(editingSemester.startDate) : ""
                  }
                />
              </label>
              <label>
                End date
                <input
                  name="endDate"
                  type="date"
                  required
                  defaultValue={
                    editingSemester ? dateInputValue(editingSemester.endDate) : ""
                  }
                />
              </label>
              <label>
                Enrollment start date
                <input
                  name="enrollmentStartDate"
                  type="date"
                  required
                  defaultValue={
                    editingSemester
                      ? dateInputValue(editingSemester.enrollmentStartDate)
                      : ""
                  }
                />
              </label>
              <label>
                Enrollment end date
                <input
                  name="enrollmentEndDate"
                  type="date"
                  required
                  defaultValue={
                    editingSemester
                      ? dateInputValue(editingSemester.enrollmentEndDate)
                      : ""
                  }
                />
              </label>
              <label>
                Status
                <select
                  name="status"
                  required
                  defaultValue={editingSemester?.status ?? "Planned"}
                >
                  <option value="Planned">Planned</option>
                  <option value="Current">Current</option>
                  <option value="Completed">Completed</option>
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <Button secondary type="button" onClick={closeModal}>
                Cancel
              </Button>
              <button className="btn" type="submit" disabled={isSubmitting}>
                <Icon name={editingSemester ? "edit" : "plus"} size={16} />{" "}
                {isSubmitting
                  ? editingSemester
                    ? "Saving..."
                    : "Creating..."
                  : editingSemester
                    ? "Save changes"
                    : "Create semester"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export function SemestersPage({ enrollment = false }: { enrollment?: boolean }) {
  return enrollment ? <EnrollmentPage /> : <SemesterManagementPage />;
}
