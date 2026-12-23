const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractErrorMessage(body: unknown): string | undefined {
  if (typeof body === "string") {
    const message = body.trim();
    if (!message || /^<(?:!doctype|html)\b/i.test(message)) return undefined;
    return message.length > 500 ? `${message.slice(0, 497)}...` : message;
  }

  if (!isRecord(body)) return undefined;

  for (const key of ["message", "error"]) {
    const value = body[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (
      isRecord(value) &&
      typeof value.message === "string" &&
      value.message.trim()
    ) {
      return value.message.trim();
    }
  }

  const errors = body.errors;
  const entries = Array.isArray(errors)
    ? errors
    : isRecord(errors)
      ? Object.values(errors)
      : [];
  const messages = entries.flatMap((entry) => {
    if (typeof entry === "string" && entry.trim()) return [entry.trim()];
    if (
      isRecord(entry) &&
      typeof entry.message === "string" &&
      entry.message.trim()
    ) {
      return [entry.message.trim()];
    }
    return [];
  });
  return messages.length ? messages.join("; ") : undefined;
}

// Generic API request function
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T | undefined> {
  let response: Response;
  const token =
    typeof localStorage !== "undefined"
      ? localStorage.getItem("sdts_token")
      : null;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(`Unable to connect to the backend.${detail}`);
  }

  let responseText: string;
  try {
    responseText = await response.text();
  } catch (error) {
    const detail = error instanceof Error ? `: ${error.message}` : "";
    throw new Error(`Unable to read the backend response${detail}.`);
  }

  let responseBody: unknown;
  let isJson = false;
  if (responseText.trim()) {
    try {
      responseBody = JSON.parse(responseText);
      isJson = true;
    } catch {
      responseBody = responseText;
    }
  }

  if (!response.ok) {
    const backendMessage = extractErrorMessage(responseBody);
    const status = `${response.status}${response.statusText ? ` ${response.statusText}` : ""}`;
    throw new ApiRequestError(
      backendMessage || `Request failed (${status}).`,
      response.status,
    );
  }

  if (!responseText.trim()) return undefined;
  if (!isJson) {
    throw new Error("The backend returned a non-JSON response.");
  }

  return responseBody as T;
}

export interface ApiCourse {
  _id: string;
  courseCode: string;
  courseName: string;
  department: string;
  creditHours: number;
  instructor?: string;
  semester: number;
  academicYear: string;
  enrolledStudents: number;
  capacity: number;
  status: "Active" | "Inactive";
  createdAt?: string;
  updatedAt?: string;
}

export type CourseInput = Omit<ApiCourse, "_id" | "createdAt" | "updatedAt">;

export interface CoursesResponse {
  success: boolean;
  count: number;
  data: ApiCourse[];
}

export interface CourseMutationResponse {
  success: boolean;
  message: string;
  data: ApiCourse;
}

export async function getCourses(): Promise<CoursesResponse> {
  const response = await apiRequest<CoursesResponse>("/courses");
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading courses.",
    );
  }
  return response;
}

export async function createCourse(
  course: CourseInput,
): Promise<CourseMutationResponse | undefined> {
  return apiRequest<CourseMutationResponse>("/courses", {
    method: "POST",
    body: JSON.stringify(course),
  });
}

export async function updateCourse(
  id: string,
  course: CourseInput,
): Promise<CourseMutationResponse | undefined> {
  return apiRequest<CourseMutationResponse>(
    `/courses/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(course),
    },
  );
}

export async function deleteCourse(
  id: string,
): Promise<CourseMutationResponse | undefined> {
  return apiRequest<CourseMutationResponse>(
    `/courses/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );
}

// Student interface
export interface Student {
  _id: string;
  name: string;
  email: string;
  studentId: string;
  department: string;
  semester: number;
  createdAt?: string;
  updatedAt?: string;
}

// API response interface
export interface StudentsResponse {
  success: boolean;
  count: number;
  data: Student[];
}

// Get all students
export async function getStudents(): Promise<StudentsResponse> {
  const response = await apiRequest<StudentsResponse>("/students");
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading students.",
    );
  }
  return response;
}

export interface ApiSemester {
  _id: string;
  name: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  enrollmentStartDate: string;
  enrollmentEndDate: string;
  status: "Planned" | "Current" | "Completed";
  createdAt?: string;
  updatedAt?: string;
}

export type SemesterInput = Omit<
  ApiSemester,
  "_id" | "createdAt" | "updatedAt"
>;

export interface SemestersResponse {
  success: boolean;
  count: number;
  data: ApiSemester[];
}

export interface SemesterResponse {
  success: boolean;
  data: ApiSemester;
}

export interface SemesterMutationResponse extends SemesterResponse {
  message: string;
}

export async function getSemesters(): Promise<SemestersResponse> {
  const response = await apiRequest<SemestersResponse>("/semesters");
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading semesters.",
    );
  }
  return response;
}

export async function getCurrentSemester(): Promise<ApiSemester | null> {
  try {
    const response = await apiRequest<SemesterResponse>("/semesters/current");
    if (!response) {
      throw new Error(
        "The backend returned an empty response while loading the current semester.",
      );
    }
    if (!response.success || !response.data) {
      throw new Error(
        "The current semester API returned an unsuccessful response.",
      );
    }
    return response.data;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function createSemester(
  semester: SemesterInput,
): Promise<SemesterMutationResponse | undefined> {
  return apiRequest<SemesterMutationResponse>("/semesters", {
    method: "POST",
    body: JSON.stringify(semester),
  });
}

export async function updateSemester(
  id: string,
  semester: SemesterInput,
): Promise<SemesterMutationResponse | undefined> {
  return apiRequest<SemesterMutationResponse>(
    `/semesters/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(semester),
    },
  );
}

export async function deleteSemester(
  id: string,
): Promise<SemesterMutationResponse | undefined> {
  return apiRequest<SemesterMutationResponse>(
    `/semesters/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );
}

export type EnrollmentStatus = "Active" | "Withdrawn" | "Completed";

export interface EnrollmentStudentReference {
  _id: string;
  name: string;
  studentId: string;
}

export interface EnrollmentCourseReference {
  _id: string;
  courseCode: string;
  courseName: string;
}

export interface EnrollmentSemesterReference {
  _id: string;
  name: string;
  academicYear: string;
}

export interface ApiEnrollment {
  _id: string;
  student: EnrollmentStudentReference | string | null;
  course: EnrollmentCourseReference | string | null;
  semester: EnrollmentSemesterReference | string | null;
  enrolledAt: string;
  status: EnrollmentStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface EnrollmentsResponse {
  success: boolean;
  count: number;
  data: ApiEnrollment[];
}

export interface EnrollmentInput {
  studentId: string;
  courseId: string;
  semesterId: string;
  enrolledAt: string;
}

export interface EnrollmentMutationResponse {
  success: boolean;
  message: string;
  data: {
    _id: string;
    status: EnrollmentStatus;
  };
}

export async function getEnrollments(): Promise<EnrollmentsResponse> {
  const response = await apiRequest<EnrollmentsResponse>("/enrollments");
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading enrollments.",
    );
  }
  return response;
}

export async function getEnrollmentsByCourse(
  courseId: string,
): Promise<EnrollmentsResponse> {
  const response = await apiRequest<EnrollmentsResponse>(
    `/enrollments/course/${encodeURIComponent(courseId)}`,
  );
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading course enrollments.",
    );
  }
  return response;
}

export async function createEnrollment(
  enrollment: EnrollmentInput,
): Promise<EnrollmentMutationResponse | undefined> {
  return apiRequest<EnrollmentMutationResponse>("/enrollments", {
    method: "POST",
    body: JSON.stringify(enrollment),
  });
}

export async function updateEnrollment(
  id: string,
  status: EnrollmentStatus,
): Promise<EnrollmentMutationResponse | undefined> {
  return apiRequest<EnrollmentMutationResponse>(
    `/enrollments/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify({ status }),
    },
  );
}

export async function withdrawEnrollment(
  id: string,
): Promise<EnrollmentMutationResponse | undefined> {
  return apiRequest<EnrollmentMutationResponse>(
    `/enrollments/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );
}

export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";

export interface ApiAttendanceSession {
  _id: string;
  course: ApiCourse | string;
  semester: ApiSemester | string;
  sessionDate: string;
  title: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceSessionInput {
  courseId: string;
  semesterId: string;
  sessionDate: string;
  title: string;
  notes?: string;
}

export interface AttendanceSessionUpdateInput {
  courseId?: string;
  semesterId?: string;
  sessionDate?: string;
  title?: string;
  notes?: string;
}

export interface AttendanceSessionsResponse {
  success: boolean;
  count: number;
  data: ApiAttendanceSession[];
}

export interface AttendanceSessionResponse {
  success: boolean;
  message?: string;
  data: ApiAttendanceSession;
}

export interface AttendanceSessionMutationResponse {
  success: boolean;
  message: string;
  data: ApiAttendanceSession;
}

export interface AttendanceRecordEntryInput {
  studentId: string;
  status: AttendanceStatus;
  note?: string;
}

export interface AttendanceRecordUpdateInput {
  status?: AttendanceStatus;
  note?: string;
}

export interface ApiAttendanceRecord {
  _id: string;
  session: ApiAttendanceSession | string | null;
  student: Student | string | null;
  enrollment: ApiEnrollment | string | null;
  status: AttendanceStatus;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceRecordsResponse {
  success: boolean;
  count: number;
  data: ApiAttendanceRecord[];
}

export interface MarkAttendanceResponse {
  success: boolean;
  data: {
    saved: number;
    updated: number;
  };
}

export interface AttendanceRecordMutationResponse {
  success: boolean;
  message: string;
  data: ApiAttendanceRecord;
}

export interface ApiStudentAttendanceSummary {
  course: ApiCourse | string;
  semester: ApiSemester | string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attendanceRate: number | null;
}

export interface StudentAttendanceSummaryResponse {
  success: boolean;
  count: number;
  data: ApiStudentAttendanceSummary[];
}

export interface ApiAttendanceReportRow {
  student: Student | string | null;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attendanceRate: number | null;
}

export interface AttendanceReportResponse {
  success: boolean;
  count: number;
  data: ApiAttendanceReportRow[];
}
export async function getAnalyticsOverview(filters?: {
  page?: number;
  limit?: number;
  courseId?: string;
  semesterId?: string;
  studentId?: string;
  department?: string;
  from?: string;
  to?: string;
}): Promise<AnalyticsOverviewResponse> {
  const search = new URLSearchParams();

  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== "") {
        search.set(key, String(value));
      }
    });
  }

  const query = search.toString();

  const response = await apiRequest<AnalyticsOverviewResponse>(
    `/analytics/overview${query ? `?${query}` : ""}`,
  );

  if (!response) {
    throw new Error("Unable to load analytics overview.");
  }

  return response;
}
function buildQuerySuffix(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value.trim()) {
      search.set(key, value.trim());
    }
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

export async function getAttendanceSessions(filters?: {
  courseId?: string;
  semesterId?: string;
  date?: string;
}): Promise<AttendanceSessionsResponse> {
  const query = buildQuerySuffix({
    courseId: filters?.courseId,
    semesterId: filters?.semesterId,
    date: filters?.date,
  });
  const response = await apiRequest<AttendanceSessionsResponse>(
    `/attendance/sessions${query}`,
  );
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading attendance sessions.",
    );
  }
  return response;
}

export async function getAttendanceSession(
  id: string,
): Promise<AttendanceSessionResponse> {
  const response = await apiRequest<AttendanceSessionResponse>(
    `/attendance/sessions/${encodeURIComponent(id)}`,
  );
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading the attendance session.",
    );
  }
  return response;
}

export async function createAttendanceSession(
  payload: AttendanceSessionInput,
): Promise<AttendanceSessionMutationResponse | undefined> {
  return apiRequest<AttendanceSessionMutationResponse>("/attendance/sessions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateAttendanceSession(
  id: string,
  payload: AttendanceSessionUpdateInput,
): Promise<AttendanceSessionMutationResponse | undefined> {
  return apiRequest<AttendanceSessionMutationResponse>(
    `/attendance/sessions/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteAttendanceSession(
  id: string,
): Promise<AttendanceSessionMutationResponse | undefined> {
  return apiRequest<AttendanceSessionMutationResponse>(
    `/attendance/sessions/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );
}

export async function markSessionAttendance(
  sessionId: string,
  entries: AttendanceRecordEntryInput[],
): Promise<MarkAttendanceResponse | undefined> {
  return apiRequest<MarkAttendanceResponse>(
    `/attendance/sessions/${encodeURIComponent(sessionId)}/records`,
    {
      method: "POST",
      body: JSON.stringify(entries),
    },
  );
}

export async function updateAttendanceRecord(
  recordId: string,
  payload: AttendanceRecordUpdateInput,
): Promise<AttendanceRecordMutationResponse | undefined> {
  return apiRequest<AttendanceRecordMutationResponse>(
    `/attendance/records/${encodeURIComponent(recordId)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
}

export async function getAttendanceRecords(filters?: {
  studentId?: string;
  sessionId?: string;
  courseId?: string;
}): Promise<AttendanceRecordsResponse> {
  const query = buildQuerySuffix({
    studentId: filters?.studentId,
    sessionId: filters?.sessionId,
    courseId: filters?.courseId,
  });
  const response = await apiRequest<AttendanceRecordsResponse>(
    `/attendance/records${query}`,
  );
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading attendance records.",
    );
  }
  return response;
}

export async function getStudentAttendanceHistory(
  studentId: string,
): Promise<AttendanceRecordsResponse> {
  const response = await apiRequest<AttendanceRecordsResponse>(
    `/attendance/history/students/${encodeURIComponent(studentId)}`,
  );
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading student attendance history.",
    );
  }
  return response;
}

export async function getCourseAttendanceHistory(
  courseId: string,
): Promise<AttendanceRecordsResponse> {
  const response = await apiRequest<AttendanceRecordsResponse>(
    `/attendance/history/courses/${encodeURIComponent(courseId)}`,
  );
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading course attendance history.",
    );
  }
  return response;
}

export async function getStudentAttendanceSummary(
  studentId: string,
): Promise<StudentAttendanceSummaryResponse> {
  const response = await apiRequest<StudentAttendanceSummaryResponse>(
    `/attendance/summary/${encodeURIComponent(studentId)}`,
  );
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading student attendance summary.",
    );
  }
  return response;
}

export async function getAttendanceReport(filters?: {
  courseId?: string;
  semesterId?: string;
}): Promise<AttendanceReportResponse> {
  const query = buildQuerySuffix({
    courseId: filters?.courseId,
    semesterId: filters?.semesterId,
  });
  const response = await apiRequest<AttendanceReportResponse>(
    `/attendance/reports${query}`,
  );
  if (!response) {
    throw new Error(
      "The backend returned an empty response while loading attendance report.",
    );
  }
  return response;
}

// ==========================================
// EXAMINATION AND RESULTS API
// ==========================================

export interface ApiExamination {
  _id: string;
  course: ApiCourse | string;
  semester: ApiSemester | string;
  title: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
  published: boolean;
  publishedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  assessmentCategory:
    | "Assignment"
    | "Quiz"
    | "Midterm"
    | "Final"
    | "Project"
    | "Lab"
    | "Other";

  weightPercentage: number;
}

export interface ExaminationInput {
  courseId: string;
  semesterId: string;
  title: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
  assessmentCategory:
    | "Assignment"
    | "Quiz"
    | "Midterm"
    | "Final"
    | "Project"
    | "Lab"
    | "Other";

  weightPercentage: number;
}

export interface ExaminationsResponse {
  success: boolean;
  count: number;
  data: ApiExamination[];
}

export interface ExaminationMutationResponse {
  success: boolean;
  message: string;
  data: ApiExamination;
}

export interface ExaminationResultEntryInput {
  studentId: string;
  marks: number;
  grade?: string;
}

export interface ApiExaminationResult {
  _id: string;
  examination: ApiExamination | string;
  student: Student | string;
  enrollment: ApiEnrollment | string;
  marks: number;
  grade?: string;
  createdAt?: string;
}

export interface ExaminationResultsResponse {
  success: boolean;
  count: number;
  data: ApiExaminationResult[];
}

export interface ExaminationStatistics {
  count: number;
  averageMarks: number | null;
  highestMarks: number | null;
  lowestMarks: number | null;
  passRate: number | null;
  failRate: number | null;
  gradeDistribution: { grade: string; count: number }[];
  gradeDistributionAvailable: boolean;
}

// Get all examinations
export async function getExaminations(): Promise<ExaminationsResponse> {
  const response = await apiRequest<ExaminationsResponse>("/examinations");

  if (!response) {
    throw new Error("Unable to load examinations.");
  }

  return response;
}

// Create an examination
export async function createExamination(
  payload: ExaminationInput,
): Promise<ExaminationMutationResponse> {
  const response = await apiRequest<ExaminationMutationResponse>(
    "/examinations",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );

  if (!response) {
    throw new Error("Unable to create examination.");
  }

  return response;
}

// Update an examination
export async function updateExamination(
  id: string,
  payload: Partial<ExaminationInput>,
): Promise<ExaminationMutationResponse> {
  const response = await apiRequest<ExaminationMutationResponse>(
    `/examinations/${encodeURIComponent(id)}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );

  if (!response) {
    throw new Error("Unable to update examination.");
  }

  return response;
}

// Delete an examination
export async function deleteExamination(id: string): Promise<void> {
  await apiRequest(`/examinations/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// Publish examination results
export async function publishExamination(
  id: string,
): Promise<ExaminationMutationResponse> {
  const response = await apiRequest<ExaminationMutationResponse>(
    `/examinations/${encodeURIComponent(id)}/publish`,
    { method: "PUT" },
  );

  if (!response) {
    throw new Error("Unable to publish examination.");
  }

  return response;
}

// Get examination statistics
export async function getExaminationStatistics(
  id: string,
): Promise<{ success: boolean; data: ExaminationStatistics }> {
  const response = await apiRequest<{
    success: boolean;
    data: ExaminationStatistics;
  }>(`/examinations/${encodeURIComponent(id)}/statistics`);

  if (!response) {
    throw new Error("Unable to load examination statistics.");
  }

  return response;
}

// Get saved draft marks
export async function getPublishedExaminationResults(
  id: string,
): Promise<ExaminationResultsResponse> {
  const response = await apiRequest<ExaminationResultsResponse>(
    `/results/examination/${encodeURIComponent(id)}`,
  );

  if (!response) {
    throw new Error("Unable to load published examination results.");
  }

  return response;
}
// Save marks for multiple students
export async function createBulkExaminationResults(
  examId: string,
  results: ExaminationResultEntryInput[],
): Promise<ExaminationResultsResponse> {
  const response = await apiRequest<ExaminationResultsResponse>(
    "/results/bulk",
    {
      method: "POST",
      body: JSON.stringify({ examId, results }),
    },
  );

  if (!response) {
    throw new Error("Unable to save examination marks.");
  }

  return response;
}

// Update an existing student's result
export async function updateExaminationResult(
  id: string,
  payload: { marks?: number; grade?: string },
): Promise<{ success: boolean; data: ApiExaminationResult }> {
  const response = await apiRequest<{
    success: boolean;
    data: ApiExaminationResult;
  }>(`/results/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

  if (!response) {
    throw new Error("Unable to update examination result.");
  }

  return response;
}

export interface StudentTwinData {
  student: Student;

  academic: {
    currentCgpa: number | null;
    gpaAvailable: boolean;
    gpaUnavailableReason: string | null;
    completedCourseCreditHours: number;
    coursePerformance: {
      course: ApiCourse;
      semester: ApiSemester;
      creditHours: number;
      finalPercentage: number | null;
      grade: string | null;
      gradePoints: number | null;
      status: "COMPLETED" | "INCOMPLETE";
    }[];
    semesterPerformance: {
      semester: ApiSemester;
      enrollmentCount: number;
      publishedAssessmentCount: number;
      averageAssessmentPercentage: number | null;
      attendanceRate: number | null;
      gpa: number | null;
    }[];
  };

  currentCourses: ApiEnrollment[];

  attendance: {
    present: number;
    absent: number;
    late: number;
    excused: number;
    totalSessions: number;
    attendanceRate: number | null;
    courseSummaries: {
      course: ApiCourse;
      semester: ApiSemester;
      present: number;
      absent: number;
      late: number;
      excused: number;
      totalSessions: number;
      attendanceRate: number | null;
    }[];
  };

  examinations: {
    publishedResults: {
      examination: ApiExamination;
      marks: number;
      maxMarks: number;
      passingMarks: number;
      percentage: number;
      passed: boolean;
      grade: string | null;
    }[];
    averageAssessmentPercentage: number | null;
    failedAssessmentCount: number;
    incompleteAssessments: ApiExamination[];
  };

  progress: {
    completedCourseCreditHours: number;
    currentCourseCount: number;
    degreeCompletionPercentage: number | null;
    unavailableReason: string;
  };

  trend: {
    direction: string;
    change: number | null;
    points: {
      semester: ApiSemester;
      averageAssessmentPercentage: number;
    }[];
  };

  risk: {
    level: "LOW" | "MEDIUM" | "HIGH" | "INSUFFICIENT_DATA";
    indicators: {
      type: string;
      value: number;
      reason: string;
    }[];
    method: string;
  };
}

export interface StudentTwinResponse {
  success: boolean;
  data: StudentTwinData;
}

export async function getStudentTwin(
  studentId: string,
): Promise<StudentTwinResponse> {
  const response = await apiRequest<StudentTwinResponse>(
    `/twin/${encodeURIComponent(studentId)}`,
  );

  if (!response) {
    throw new Error("Unable to load student digital twin.");
  }

  return response;
}

// ==========================================
// ANALYTICS API
// ==========================================

export interface AnalyticsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AnalyticsPaginatedData<T> {
  data: T[];
  meta: AnalyticsPagination;
}

export interface AnalyticsOverview {
  totalStudents: number;
  activeCourses: number;
  totalEnrollments: number;
  activeEnrollments: number;
  averageAttendance: number | null;
  averageGpa: number | null;
  gpaUnavailableReason: string | null;
  departmentDistribution: AnalyticsPaginatedData<{
    _id: string;
    count: number;
  }>;
  departmentEnrollmentDistribution: AnalyticsPaginatedData<{
    _id: string;
    count: number;
  }>;
  courseEnrollmentDistribution: AnalyticsPaginatedData<{
    courseId: string;
    courseCode: string;
    courseName: string;
    department: string;
    count: number;
  }>;
  semesterEnrollmentDistribution: AnalyticsPaginatedData<{
    semesterId: string;
    name: string;
    academicYear: string;
    count: number;
  }>;
}

export interface AnalyticsOverviewResponse {
  success: boolean;
  data: AnalyticsOverview;
}

export interface SemesterPerformancePoint {
  semester: {
    _id: string;
    name: string;
    academicYear: string;
    startDate: string;
  };
  averageAssessmentPercentage: number;
}

export interface AnalyticsPerformanceResponse {
  success: boolean;
  averageGpa: number | null;
  gpaUnavailableReason: string | null;
  semesterTrend: SemesterPerformancePoint[];
}

export interface RiskDistribution {
  low: number;
  medium: number;
  high: number;
  insufficientData: number;
  totalStudents: number;
  studentsWithData: number;
  dataAvailable: boolean;
  attendancePolicy: string;
}

export interface RiskDistributionResponse {
  success: boolean;
  data: RiskDistribution;
}

export interface DashboardActivity {
  type:
    | "examination"
    | "enrollment"
    | "attendance"
    | "course"
    | "recommendation"
    | "user";
  title: string;
  detail: string;
  timestamp: string;
}

export interface RecentActivityResponse {
  success: boolean;
  data: DashboardActivity[];
}

export async function getAnalyticsPerformance(
  limit = 100,
): Promise<AnalyticsPerformanceResponse> {
  const response = await apiRequest<AnalyticsPerformanceResponse>(
    `/analytics/performance?page=1&limit=${encodeURIComponent(String(limit))}&summaryOnly=true`,
  );
  if (!response) throw new Error("Unable to load academic performance trends.");
  return response;
}

export async function getRiskDistribution(): Promise<RiskDistributionResponse> {
  const response = await apiRequest<RiskDistributionResponse>(
    "/analytics/risk-distribution",
  );
  if (!response) throw new Error("Unable to load student risk distribution.");
  return response;
}

export async function getRecentActivity(): Promise<RecentActivityResponse> {
  const response = await apiRequest<RecentActivityResponse>(
    "/analytics/activity",
  );
  if (!response) throw new Error("Unable to load recent activity.");
  return response;
}

// ==========================================
// AUTHENTICATION, USERS, SETTINGS & RECOMMENDATIONS
// ==========================================

export interface ApiUser {
  _id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "FACULTY" | "STUDENT";
  department: string;
  studentId: string;
  status: "ACTIVE" | "INACTIVE";
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface AuthResponse {
  success: boolean;
  data: { token: string; user: ApiUser };
}

export async function login(
  email: string,
  password: string,
): Promise<AuthResponse> {
  const response = await apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!response)
    throw new Error("The backend returned an empty login response.");
  localStorage.setItem("sdts_token", response.data.token);
  localStorage.setItem("sdts_user", JSON.stringify(response.data.user));
  return response;
}

export async function getCurrentUser(): Promise<{
  success: boolean;
  data: ApiUser;
}> {
  const response = await apiRequest<{ success: boolean; data: ApiUser }>(
    "/auth/me",
  );
  if (!response) throw new Error("Unable to load the current user.");
  return response;
}

export interface UsersResponse {
  success: boolean;
  data: ApiUser[];
  pagination: { page: number; limit: number; total: number; pages: number };
  stats: {
    total: number;
    active: number;
    inactive: number;
    administrators: number;
    faculty: number;
    students: number;
  };
}

export async function getUsers(
  filters: Record<string, string | number> = {},
): Promise<UsersResponse> {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value !== undefined) query.set(key, String(value));
  });
  const response = await apiRequest<UsersResponse>(
    `/users${query.size ? `?${query}` : ""}`,
  );
  if (!response) throw new Error("Unable to load users.");
  return response;
}

export async function createUser(
  payload: Record<string, unknown>,
): Promise<{ success: boolean; data: ApiUser; message: string }> {
  const response = await apiRequest<{
    success: boolean;
    data: ApiUser;
    message: string;
  }>("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!response) throw new Error("Unable to create user.");
  return response;
}

export async function updateUser(
  id: string,
  payload: Record<string, unknown>,
): Promise<{ success: boolean; data: ApiUser; message: string }> {
  const response = await apiRequest<{
    success: boolean;
    data: ApiUser;
    message: string;
  }>(`/users/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (!response) throw new Error("Unable to update user.");
  return response;
}

export async function deleteUser(
  id: string,
  deactivate = true,
): Promise<{ success: boolean; message: string }> {
  const response = await apiRequest<{ success: boolean; message: string }>(
    `/users/${encodeURIComponent(id)}${deactivate ? "" : "?hard=true"}`,
    { method: "DELETE" },
  );
  if (!response) throw new Error("Unable to update user.");
  return response;
}

export interface ApiGradingRule {
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  gradePoints: number;
}

export interface ApiSettings {
  _id?: string;
  universityName: string;
  logoUrl: string;
  institutionEmail: string;
  contactNumber: string;
  address: string;
  academicYear: string;
  defaultSemester: string | null;
  timezone: string;
  attendanceThreshold: number;
  recommendationThreshold: number;
  gradingScale: string;
  gradingRules: ApiGradingRule[];
  notifications: {
    email: boolean;
    academicAlerts: boolean;
    attendanceAlerts: boolean;
    examinationResults: boolean;
    recommendations: boolean;
  };
  appearance: {
    theme: "light" | "dark" | "system";
    sidebarCompact: boolean;
  };
}
export async function getSettings(): Promise<{
  success: boolean;
  data: ApiSettings;
}> {
  const response = await apiRequest<{ success: boolean; data: ApiSettings }>(
    "/settings",
  );
  if (!response) throw new Error("Unable to load settings.");
  return response;
}

export async function updateSettings(
  payload: Partial<ApiSettings>,
): Promise<{ success: boolean; data: ApiSettings; message: string }> {
  const response = await apiRequest<{
    success: boolean;
    data: ApiSettings;
    message: string;
  }>("/settings", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (!response) throw new Error("Unable to save settings.");
  return response;
}

export interface ApiRecommendation {
  _id: string;
  student: Student | string | null;
  type: string;
  category:
    | "Academic Performance"
    | "Attendance"
    | "Course Improvement"
    | "Academic Progress"
    | "Study Planning";
  title: string;
  description: string;
  reason: string;
  suggestedAction: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "DISMISSED";
  evidence: Record<string, unknown>;
  course?: ApiCourse | string | null;
  history?: { status: string; changedAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface RecommendationsResponse {
  success: boolean;
  data: ApiRecommendation[];
  pagination: { page: number; limit: number; total: number; pages: number };
  stats: {
    total: number;
    high: number;
    medium: number;
    low: number;
    completed: number;
    pending: number;
  };
}

export async function getRecommendations(
  filters: Record<string, string | number> = {},
): Promise<RecommendationsResponse> {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value !== undefined) query.set(key, String(value));
  });
  const response = await apiRequest<RecommendationsResponse>(
    `/recommendations${query.size ? `?${query}` : ""}`,
  );
  if (!response) throw new Error("Unable to load recommendations.");
  return response;
}

export async function getRecommendation(
  id: string,
): Promise<{ success: boolean; data: ApiRecommendation }> {
  const response = await apiRequest<{
    success: boolean;
    data: ApiRecommendation;
  }>(`/recommendations/details/${encodeURIComponent(id)}`);
  if (!response) throw new Error("Unable to load recommendation.");
  return response;
}

export async function generateRecommendationsForStudent(
  studentId: string,
): Promise<{ success: boolean; data: ApiRecommendation[] }> {
  const response = await apiRequest<{
    success: boolean;
    data: ApiRecommendation[];
  }>(`/recommendations/generate/${encodeURIComponent(studentId)}`, {
    method: "POST",
  });
  if (!response) throw new Error("Unable to generate recommendations.");
  return response;
}

export async function updateRecommendationStatus(
  id: string,
  status: ApiRecommendation["status"],
): Promise<{ success: boolean; data: ApiRecommendation }> {
  const response = await apiRequest<{
    success: boolean;
    data: ApiRecommendation;
  }>(`/recommendations/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  if (!response) throw new Error("Unable to update recommendation.");
  return response;
}

export async function deleteRecommendation(
  id: string,
): Promise<{ success: boolean }> {
  const response = await apiRequest<{ success: boolean }>(
    `/recommendations/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  if (!response) throw new Error("Unable to delete recommendation.");
  return response;
}
