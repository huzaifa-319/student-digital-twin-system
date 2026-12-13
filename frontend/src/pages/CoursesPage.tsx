import { useCallback, useEffect, useRef, useState, type SubmitEvent } from "react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { PageHead } from "../components/ui/PageHead";
import {
  createCourse,
  deleteCourse,
  getCourses,
  updateCourse,
  type ApiCourse,
  type CourseInput,
} from "../services/api";

type CourseFormValidation =
  | { valid: true; values: CourseInput }
  | { valid: false; error: string };

function validateCourseForm(form: HTMLFormElement): CourseFormValidation {
  const formData = new FormData(form);
  const courseCode = String(formData.get("courseCode") ?? "").trim();
  const courseName = String(formData.get("courseName") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim();
  const creditHoursValue = String(formData.get("creditHours") ?? "").trim();
  const instructor = String(formData.get("instructor") ?? "").trim();
  const semesterValue = String(formData.get("semester") ?? "").trim();
  const academicYear = String(formData.get("academicYear") ?? "").trim();
  const enrolledStudentsValue = String(formData.get("enrolledStudents") ?? "").trim();
  const capacityValue = String(formData.get("capacity") ?? "").trim();
  const status = String(formData.get("status") ?? "");

  if (
    !courseCode ||
    !courseName ||
    !department ||
    !creditHoursValue ||
    !semesterValue ||
    !academicYear ||
    !enrolledStudentsValue ||
    !capacityValue
  ) {
    return { valid: false, error: "Please complete all required course fields." };
  }

  const creditHours = Number(creditHoursValue);
  const semester = Number(semesterValue);
  const enrolledStudents = Number(enrolledStudentsValue);
  const capacity = Number(capacityValue);

  if (!Number.isFinite(creditHours) || creditHours <= 0) {
    return { valid: false, error: "Credit hours must be greater than zero." };
  }
  if (!Number.isInteger(semester) || semester <= 0) {
    return { valid: false, error: "Semester must be a positive whole number." };
  }
  if (!Number.isInteger(enrolledStudents) || enrolledStudents < 0) {
    return { valid: false, error: "Enrolled students must be a non-negative whole number." };
  }
  if (!Number.isInteger(capacity) || capacity <= 0) {
    return { valid: false, error: "Capacity must be a positive whole number." };
  }
  if (enrolledStudents > capacity) {
    return { valid: false, error: "Enrolled students cannot exceed capacity." };
  }
  if (status !== "Active" && status !== "Inactive") {
    return { valid: false, error: "Select a valid course status." };
  }

  return {
    valid: true,
    values: {
      courseCode,
      courseName,
      department,
      creditHours,
      instructor,
      semester,
      academicYear,
      enrolledStudents,
      capacity,
      status,
    },
  };
}

function termKey(course: Pick<ApiCourse, "semester" | "academicYear">): string {
  return JSON.stringify([course.semester, course.academicYear]);
}

export function CoursesPage() {
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [termFilter, setTermFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<ApiCourse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingCourseId, setDeletingCourseId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const mutationVersion = useRef(0);
  const submissionInProgress = useRef(false);
  const deletionInProgress = useRef(false);

  const loadCourses = useCallback(async () => {
    const sequence = ++requestSequence.current;
    const version = mutationVersion.current;
    setIsLoading(true);
    setLoadError(null);

    try {
      const response = await getCourses();
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("The courses API returned an unsuccessful response.");
      }
      if (
        requestSequence.current === sequence &&
        mutationVersion.current === version
      ) {
        setCourses(response.data);
      }
    } catch (error) {
      if (
        requestSequence.current === sequence &&
        mutationVersion.current === version
      ) {
        setLoadError(
          error instanceof Error ? error.message : "An unexpected error occurred.",
        );
      }
    } finally {
      if (requestSequence.current === sequence) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadCourses();
    return () => {
      requestSequence.current += 1;
    };
  }, [loadCourses]);

  const departments = [...new Set(courses.map((course) => course.department.trim()).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
  const terms = [
    ...new Map(courses.map((course) => [termKey(course), course])).entries(),
  ].sort(([, left], [, right]) => {
    return left.semester - right.semester || left.academicYear.localeCompare(right.academicYear);
  });

  const filteredCourses = courses.filter((course) => {
    const searchableText = [
      course.courseCode,
      course.courseName,
      course.department,
      course.instructor ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return (
      searchableText.includes(query.trim().toLowerCase()) &&
      (departmentFilter === "all" || course.department === departmentFilter) &&
      (termFilter === "all" || termKey(course) === termFilter)
    );
  });

  const activeCourses = courses.filter((course) => course.status === "Active").length;
  const departmentCount = new Set(
    courses.map((course) => course.department.trim().toLowerCase()).filter(Boolean),
  ).size;
  const totalEnrollments = courses.reduce(
    (total, course) => total + course.enrolledStudents,
    0,
  );
  const averageClassSize = courses.length
    ? (totalEnrollments / courses.length).toFixed(1)
    : "—";

  const openAddModal = () => {
    setEditingCourse(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsModalOpen(true);
  };

  const openEditModal = (course: ApiCourse) => {
    setEditingCourse(course);
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setIsModalOpen(false);
    setEditingCourse(null);
    setErrorMessage(null);
  };

  const saveCourse = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submissionInProgress.current) return;

    const form = event.currentTarget;
    const validation = validateCourseForm(form);
    if (validation.valid === false) {
      setErrorMessage(validation.error);
      setSuccessMessage(null);
      return;
    }

    const courseBeingEdited = editingCourse;
    submissionInProgress.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = courseBeingEdited
        ? await updateCourse(courseBeingEdited._id, validation.values)
        : await createCourse(validation.values);

      if (!response || !response.success || !response.data) {
        throw new Error(response?.message || "The course save was unsuccessful.");
      }

      mutationVersion.current += 1;
      if (courseBeingEdited) {
        setCourses((currentCourses) =>
          currentCourses.map((course) =>
            course._id === courseBeingEdited._id ? response.data : course,
          ),
        );
      } else {
        setCourses((currentCourses) => [response.data, ...currentCourses]);
      }
      setIsModalOpen(false);
      setEditingCourse(null);
      setErrorMessage(null);
      setSuccessMessage(
        response.message ||
          (courseBeingEdited ? "Course updated successfully." : "Course created successfully."),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Unable to ${courseBeingEdited ? "update" : "create"} course: ${error.message}`
          : `Unable to ${courseBeingEdited ? "update" : "create"} course.`,
      );
    } finally {
      submissionInProgress.current = false;
      setIsSubmitting(false);
    }
  };

  const removeCourse = async (course: ApiCourse) => {
    if (deletionInProgress.current) return;
    if (!window.confirm(`Delete "${course.courseName}"? This action cannot be undone.`)) return;

    deletionInProgress.current = true;
    setDeletingCourseId(course._id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await deleteCourse(course._id);
      if (!response || !response.success) {
        throw new Error(response?.message || "The course deletion was unsuccessful.");
      }

      mutationVersion.current += 1;
      setCourses((currentCourses) =>
        currentCourses.filter((currentCourse) => currentCourse._id !== course._id),
      );
      setSuccessMessage(response.message || "Course deleted successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Unable to delete course: ${error.message}`
          : "Unable to delete course.",
      );
    } finally {
      deletionInProgress.current = false;
      setDeletingCourseId(null);
    }
  };

  return (
    <>
      <PageHead
        title="Course Management"
        sub="Create, organize, and manage the university course catalog."
      >
        <Button icon="download" secondary>
          Import courses
        </Button>
        <Button icon="plus" onClick={openAddModal}>
          Add course
        </Button>
      </PageHead>

      {successMessage && <p role="status">{successMessage}</p>}
      {!isModalOpen && errorMessage && <p role="alert">{errorMessage}</p>}

      <div className="stats-strip card">
        <div>
          <small>Active courses</small>
          <b>{isLoading ? "—" : activeCourses}</b>
        </div>
        <div>
          <small>Departments</small>
          <b>{isLoading ? "—" : departmentCount}</b>
        </div>
        <div>
          <small>Total enrollments</small>
          <b>{isLoading ? "—" : totalEnrollments.toLocaleString()}</b>
        </div>
        <div>
          <small>Avg. class size</small>
          <b>{isLoading ? "—" : averageClassSize}</b>
        </div>
      </div>

      {loadError && (
        <div className="course-load-error" role="alert">
          <span>Unable to load courses: {loadError}</span>
          <Button secondary onClick={() => void loadCourses()}>
            Retry
          </Button>
        </div>
      )}

      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field">
            <Icon name="search" size={17} />
            <input
              aria-label="Search courses"
              placeholder="Search courses..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(event) => setDepartmentFilter(event.target.value)}
          >
            <option value="all">All departments</option>
            {departments.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by semester and academic year"
            value={termFilter}
            onChange={(event) => setTermFilter(event.target.value)}
          >
            <option value="all">All semesters</option>
            {terms.map(([key, course]) => (
              <option key={key} value={key}>
                Semester {course.semester} · {course.academicYear}
              </option>
            ))}
          </select>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Course</th>
                <th>Department</th>
                <th>Credits</th>
                <th>Instructor</th>
                <th>Students</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="course-table-message" role="status">
                    Loading courses...
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={7} className="course-table-message">
                    Course records are unavailable until the request succeeds.
                  </td>
                </tr>
              ) : filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="course-table-message">
                    {courses.length === 0
                      ? "No courses have been added yet."
                      : "No courses match your search and filters."}
                  </td>
                </tr>
              ) : (
                filteredCourses.map((course) => (
                  <tr key={course._id}>
                    <td>
                      <div className="course-name">
                        <span>
                          <Icon name="book" />
                        </span>
                        <div>
                          <b>{course.courseName}</b>
                          <small>{course.courseCode}</small>
                        </div>
                      </div>
                    </td>
                    <td>{course.department}</td>
                    <td>{course.creditHours} credits</td>
                    <td>{course.instructor?.trim() || "—"}</td>
                    <td>
                      {course.enrolledStudents} / {course.capacity}
                    </td>
                    <td>
                      <Badge tone={course.status === "Active" ? "low" : "medium"}>
                        {course.status}
                      </Badge>
                    </td>
                    <td>
                      <div className="action-icons">
                        <button
                          type="button"
                          aria-label={`Edit ${course.courseName}`}
                          onClick={() => openEditModal(course)}
                        >
                          <Icon name="edit" size={16} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${course.courseName}`}
                          disabled={deletingCourseId === course._id}
                          onClick={() => void removeCourse(course)}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop">
          <form
            className="modal course-modal"
            noValidate
            onSubmit={saveCourse}
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-modal-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="course-modal-title">
                  {editingCourse ? "Edit course" : "Add new course"}
                </h2>
                <p>
                  {editingCourse
                    ? "Update the course record and save your changes."
                    : "Enter the details for the new course."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close course form"
                onClick={closeModal}
                disabled={isSubmitting}
              >
                <Icon name="x" />
              </button>
            </div>
            {errorMessage && <p role="alert">{errorMessage}</p>}
            {isSubmitting && (
              <p role="status">
                {editingCourse ? "Saving course..." : "Creating course..."}
              </p>
            )}
            <div className="course-form-grid">
              <label>
                Course code
                <input
                  name="courseCode"
                  required
                  defaultValue={editingCourse?.courseCode ?? ""}
                  placeholder="e.g. CS301"
                  autoComplete="off"
                />
              </label>
              <label>
                Course name
                <input
                  name="courseName"
                  required
                  defaultValue={editingCourse?.courseName ?? ""}
                  placeholder="e.g. Advanced Algorithms"
                />
              </label>
              <label>
                Department
                <input
                  name="department"
                  required
                  defaultValue={editingCourse?.department ?? ""}
                  placeholder="e.g. Computer Science"
                />
              </label>
              <label>
                Credit hours
                <input
                  name="creditHours"
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  defaultValue={editingCourse?.creditHours ?? ""}
                />
              </label>
              <label>
                Instructor <span className="course-field-optional">(optional)</span>
                <input
                  name="instructor"
                  defaultValue={editingCourse?.instructor ?? ""}
                  placeholder="Instructor name"
                />
              </label>
              <label>
                Semester
                <input
                  name="semester"
                  type="number"
                  min="1"
                  step="1"
                  required
                  defaultValue={editingCourse?.semester ?? ""}
                />
              </label>
              <label>
                Academic year
                <input
                  name="academicYear"
                  required
                  defaultValue={editingCourse?.academicYear ?? ""}
                  placeholder="e.g. 2025-2026"
                />
              </label>
              <label>
                Enrolled students
                <input
                  name="enrolledStudents"
                  type="number"
                  min="0"
                  step="1"
                  required
                  defaultValue={editingCourse?.enrolledStudents ?? 0}
                />
              </label>
              <label>
                Capacity
                <input
                  name="capacity"
                  type="number"
                  min="1"
                  step="1"
                  required
                  defaultValue={editingCourse?.capacity ?? 60}
                />
              </label>
              <label>
                Status
                <select
                  name="status"
                  required
                  defaultValue={editingCourse?.status ?? "Active"}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <Button secondary type="button" onClick={closeModal}>
                Cancel
              </Button>
              <button className="btn" type="submit" disabled={isSubmitting}>
                <Icon name={editingCourse ? "edit" : "plus"} size={16} />{" "}
                {isSubmitting
                  ? editingCourse
                    ? "Saving..."
                    : "Creating..."
                  : editingCourse
                    ? "Save changes"
                    : "Create course"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
