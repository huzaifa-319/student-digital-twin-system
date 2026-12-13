const API_BASE_URL = "http://localhost:5000/api";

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
    throw new Error(backendMessage || `Request failed (${status}).`);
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
