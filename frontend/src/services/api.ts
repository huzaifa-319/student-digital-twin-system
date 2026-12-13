const API_BASE_URL = "http://localhost:5000/api";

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
    if (isRecord(value) && typeof value.message === "string" && value.message.trim()) {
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
    if (isRecord(entry) && typeof entry.message === "string" && entry.message.trim()) {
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
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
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
    throw new ApiRequestError(backendMessage || `Request failed (${status}).`, response.status);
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
    throw new Error("The backend returned an empty response while loading courses.");
  }
  return response;
}

export async function createCourse(course: CourseInput): Promise<CourseMutationResponse | undefined> {
  return apiRequest<CourseMutationResponse>("/courses", {
    method: "POST",
    body: JSON.stringify(course),
  });
}

export async function updateCourse(
  id: string,
  course: CourseInput,
): Promise<CourseMutationResponse | undefined> {
  return apiRequest<CourseMutationResponse>(`/courses/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(course),
  });
}

export async function deleteCourse(id: string): Promise<CourseMutationResponse | undefined> {
  return apiRequest<CourseMutationResponse>(`/courses/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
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
    throw new Error("The backend returned an empty response while loading students.");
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

export type SemesterInput = Omit<ApiSemester, "_id" | "createdAt" | "updatedAt">;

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
    throw new Error("The backend returned an empty response while loading semesters.");
  }
  return response;
}

export async function getCurrentSemester(): Promise<ApiSemester | null> {
  try {
    const response = await apiRequest<SemesterResponse>("/semesters/current");
    if (!response) {
      throw new Error("The backend returned an empty response while loading the current semester.");
    }
    if (!response.success || !response.data) {
      throw new Error("The current semester API returned an unsuccessful response.");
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
  return apiRequest<SemesterMutationResponse>(`/semesters/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(semester),
  });
}

export async function deleteSemester(
  id: string,
): Promise<SemesterMutationResponse | undefined> {
  return apiRequest<SemesterMutationResponse>(`/semesters/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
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
    throw new Error("The backend returned an empty response while loading enrollments.");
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
  return apiRequest<EnrollmentMutationResponse>(`/enrollments/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  });
}

export async function withdrawEnrollment(
  id: string,
): Promise<EnrollmentMutationResponse | undefined> {
  return apiRequest<EnrollmentMutationResponse>(`/enrollments/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
