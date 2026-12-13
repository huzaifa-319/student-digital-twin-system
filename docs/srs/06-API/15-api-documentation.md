# API Documentation

**Project:** Student Digital Twin System (SDTS)  
**Document ID:** SDTS-API-015  
**Standard:** IEEE/ISO/IEC 12207:2017 — Software Design Process  
**Version:** 1.0  
**Base URL:** `https://sdts.university.edu/api`  
**Date:** 2026-10-01

---

> **Implementation note for this repository:** The running backend uses Express, Mongoose, and MongoDB, and currently has no authentication middleware or user model. Routes below therefore follow the existing unprotected API pattern. Examination result read endpoints return results only after an examination is published; this publication check does not replace authentication or role-based authorization.

## 1. General Conventions

### 1.1 Authentication

The target API design calls for bearer JWT authentication, but this repository does not yet implement authentication routes, an account model, or authorization middleware. Current endpoints are accessible without a token and must not be deployed publicly as an authenticated system until those controls are added.

### 1.2 Response Format

```json
{
  "success": true,
  "data": { ... }
}
```

Errors:
```json
{
  "success": false,
  "message": "Descriptive error message",
  "errors": [ ... ]  // Optional: validation errors array
}
```

### 1.3 HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | OK — successful GET/PUT |
| 201 | Created — successful POST |
| 204 | No Content — successful DELETE |
| 400 | Bad Request — validation error |
| 401 | Unauthorized — missing/invalid token |
| 403 | Forbidden — valid token, insufficient role |
| 404 | Not Found — resource does not exist |
| 409 | Conflict — unique constraint violation |
| 422 | Unprocessable Entity — business rule violation |
| 500 | Internal Server Error |

### 1.4 Pagination

List endpoints support:
```
GET /students?page=1&limit=20&search=john
```
Response includes:
```json
{
  "data": [...],
  "meta": { "page": 1, "limit": 20, "total": 150, "totalPages": 8 }
}
```

---

## 2. Authentication Endpoints

### POST /auth/login

Log in and receive JWT tokens.

**Request body:**
```json
{
  "email": "student@university.edu",
  "password": "SecurePass@123"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGci...",
    "refreshToken": "eyJhbGci...",
    "user": {
      "id": "clxxx",
      "email": "student@university.edu",
      "role": "STUDENT"
    }
  }
}
```

**Response 401:** `"Invalid email or password"`  
**Response 401:** `"Account is locked until 2026-11-01T10:00:00Z"`

---

### POST /auth/refresh

Exchange a valid refresh token for a new access token.

**Request body:**
```json
{ "refreshToken": "eyJhbGci..." }
```

**Response 200:** `{ "token": "eyJhbGci...", "refreshToken": "eyJhbGci..." }`  
**Response 401:** `"Refresh token invalid or expired"`

---

### POST /auth/logout

Invalidate the refresh token.

**Request body:** `{ "refreshToken": "..." }`  
**Response 200:** `{ "success": true, "message": "Logged out" }`  
**Auth required:** Yes

---

### PUT /auth/change-password

**Roles:** All  
**Request body:** `{ "currentPassword": "...", "newPassword": "..." }`  
**Response 200:** `{ "success": true, "message": "Password updated" }`

---

## 3. Student Endpoints

### GET /students

List all students (paginated, searchable).  
**Roles:** ADVISOR, DEPT_ADMIN, SYS_ADMIN, MANAGEMENT  
**Query params:** `page`, `limit`, `search` (name/student ID), `programId`, `status`

**Response 200:**
```json
{
  "data": [
    {
      "id": "clxxx",
      "studentIdNo": "U2024001",
      "firstName": "Ali",
      "lastName": "Khan",
      "program": "Computer Science",
      "status": "ACTIVE",
      "currentCgpa": 3.42,
      "atRiskLevel": "LOW"
    }
  ],
  "meta": { "page": 1, "total": 245 }
}
```

---

### GET /students/:id

Get full student profile.  
**Roles:** STUDENT (own only), ADVISOR (assigned only), ADMIN  
**Response 200:** Full student object with program, advisor, enrollment summary.

---

### POST /students

Create a new student account.  
**Roles:** SYS_ADMIN, DEPT_ADMIN  
**Request body:**
```json
{
  "email": "newstudent@university.edu",
  "password": "Temp@12345",
  "studentIdNo": "U2026001",
  "firstName": "Fatima",
  "lastName": "Hassan",
  "programId": "clyyy",
  "enrollmentYear": 2026
}
```
**Response 201:** Created student object.

---

### PUT /students/:id

Update student profile.  
**Roles:** SYS_ADMIN, DEPT_ADMIN  
**Request body:** Partial student fields.

---

### DELETE /students/:id

Soft-delete (set status = INACTIVE).  
**Roles:** SYS_ADMIN only  
**Response 204**

---

## 4. Course & Enrollment Endpoints

### GET /courses

List all courses stored in the MongoDB catalog.
**Response 200:**
```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "_id": "675a1234567890abcdef1234",
      "courseCode": "CS301",
      "courseName": "Advanced Algorithms",
      "department": "Computer Science",
      "creditHours": 4,
      "instructor": "Dr. Ahmad",
      "semester": 5,
      "academicYear": "2026-2027",
      "enrolledStudents": 0,
      "capacity": 60,
      "status": "Active"
    }
  ]
}
```

### GET /courses/:id

Get one course by MongoDB ObjectId. Returns `400` for an invalid ID or `404` when no course exists.

### POST /courses

Create a course. `courseCode`, `courseName`, `department`, `creditHours`, `semester`, and `academicYear` are required. `instructor` is optional; `enrolledStudents`, `capacity`, and `status` default to `0`, `60`, and `"Active"`.

**Request body:**
```json
{
  "courseCode": "CS301",
  "courseName": "Advanced Algorithms",
  "department": "Computer Science",
  "creditHours": 4,
  "instructor": "Dr. Ahmad",
  "semester": 5,
  "academicYear": "2026-2027"
}
```

**Response 201:** `{ "success": true, "message": "Course created successfully.", "data": { ... } }`

**Response 400:** Invalid or missing course fields.

**Response 409:** Duplicate course code.

### PUT /courses/:id

Update the supplied course fields. Uses the same validation rules as course creation and returns `400` for an invalid ID or update, `404` when no course exists, and `409` for a duplicate course code.

### DELETE /courses/:id

Delete a course by MongoDB ObjectId. Returns `400` for an invalid ID or `404` when no course exists. A successful response includes the deleted course in `data`.

### POST /course-offerings

Create a course offering (course + semester + teacher).  
**Roles:** DEPT_ADMIN, SYS_ADMIN  

### POST /enrollments

Enroll a student in a course offering.  
**Roles:** DEPT_ADMIN, SYS_ADMIN  
**Request body:** `{ "studentId": "...", "courseOfferingId": "..." }`  
**Response 201** or **409** if already enrolled or prerequisite not met.

### DELETE /enrollments/:id

Withdraw a student.  
**Roles:** DEPT_ADMIN, SYS_ADMIN  

---

## 5. Attendance Endpoints

### GET /attendance

Get attendance records.  
**Roles:** TEACHER (own courses), ADVISOR, ADMIN  
**Query:** `courseOfferingId`, `date`, `studentId`

### POST /attendance

Mark attendance for a session.  
**Roles:** TEACHER (assigned courses only)  
**Request body:**
```json
{
  "courseOfferingId": "clxxx",
  "sessionDate": "2026-11-10",
  "records": [
    { "studentId": "clyyy", "status": "PRESENT" },
    { "studentId": "clzzz", "status": "ABSENT" }
  ]
}
```
**Response 201:** `{ "saved": 30, "updated": 0 }`  
**Note:** Uses upsert — duplicate date+course+student updates the existing record.

---

### GET /attendance/summary/:studentId

Get attendance percentage per course for a student.  
**Roles:** STUDENT (own), ADVISOR, ADMIN  
**Response 200:**
```json
{
  "data": [
    {
      "courseOfferingId": "clxxx",
      "courseName": "Data Structures",
      "attendanceRate": 82.5,
      "present": 33, "absent": 5, "late": 2, "excused": 0
    }
  ]
}
```

---

## 6. Grade Endpoints

### GET /grades/:enrollmentId

Get grade for an enrollment.  
**Roles:** STUDENT (own), TEACHER (own courses), ADVISOR, ADMIN  

### POST /grades

Enter or update a grade.  
**Roles:** TEACHER (assigned courses only)  
**Request body:**
```json
{
  "enrollmentId": "clxxx",
  "gradeLetter": "A-",
  "gradePoints": 3.67
}
```
**Response 201** or **200** if updating.

### PUT /grades/:id/finalize

Finalize a grade (no more edits by teacher).  
**Roles:** TEACHER (assigned courses only)  
**Response 200:** Finalized grade object.

---

## 7. Digital Twin Endpoints

### GET /twin/:studentId

Get the full digital twin for a student.  
**Roles:** STUDENT (own), ADVISOR (assigned), ADMIN  
**Response 200:**
```json
{
  "data": {
    "studentId": "clxxx",
    "academic": {
      "currentCgpa": 3.42,
      "totalCreditsEarned": 60,
      "gpaHistory": [
        { "semester": "Fall 2024", "gpa": 3.2 },
        { "semester": "Spring 2025", "gpa": 3.5 }
      ]
    },
    "behavior": {
      "engagementScore": 78.5,
      "avgAttendanceRate": 85.0,
      "assignmentSubmissionRate": 92.0
    },
    "skills": [
      { "domain": "Programming", "level": 3, "expectedLevel": 4 }
    ],
    "career": {
      "goal": "Software Engineer",
      "readinessScore": 72.0
    },
    "performance": {
      "predictedGpa": 3.50,
      "atRiskScore": 22.5,
      "atRiskLevel": "LOW",
      "explanation": ["Strong attendance", "Consistent submission rate"]
    },
    "lastRefreshedAt": "2026-11-10T09:30:00Z"
  }
}
```

---

## 8. Recommendation Endpoints

### GET /recommendations/:studentId

Get active recommendations for a student.  
**Roles:** STUDENT (own), ADVISOR (assigned)  

### PUT /recommendations/:id/feedback

Record student feedback on a recommendation.  
**Request body:** `{ "feedback": "HELPFUL" | "NOT_HELPFUL" }`  
**Response 200**

### PUT /recommendations/:id/dismiss

Dismiss a recommendation (won't show again this semester).  
**Response 200**

---

## 9. Report Endpoints

### POST /reports

Request a report. Report generation is async.  
**Roles:** Depends on report type  
**Request body:**
```json
{
  "type": "STUDENT_PERFORMANCE" | "TRANSCRIPT" | "AT_RISK" | "DEPARTMENT",
  "params": {
    "studentId": "clxxx",
    "semesterId": "clyyy",
    "format": "PDF" | "CSV"
  }
}
```
**Response 202 Accepted:** `{ "jobId": "clzzz", "estimatedReadyIn": 15 }`

### GET /reports/:jobId

Poll for report status / download when ready.  
**Response 200 (ready):** `{ "status": "READY", "downloadUrl": "/reports/files/clzzz.pdf" }`  
**Response 202 (pending):** `{ "status": "PENDING" }`

---

## 10. Notification Endpoints

### GET /notifications

Get current user's notifications (paginated).  
**Query:** `unreadOnly=true`  
**Response 200:** Array of notification objects.

### PUT /notifications/:id/read

Mark a notification as read.  
**Response 200**

### PUT /notifications/read-all

Mark all notifications as read.  
**Response 200**

---

## 11. Admin Endpoints

### GET /admin/stats

System-wide statistics dashboard.  
**Roles:** SYS_ADMIN, MANAGEMENT  
**Response 200:**
```json
{
  "data": {
    "totalStudents": 1200,
    "activeStudents": 980,
    "atRiskHigh": 47,
    "atRiskMedium": 132,
    "avgCgpa": 2.87
  }
}
```

### GET /admin/users

List all users.  
**Roles:** SYS_ADMIN  

### POST /admin/users

Create any system user.  
**Roles:** SYS_ADMIN  

---

## 12. AI Service Endpoints (Internal — not exposed to public)

These endpoints are called by the Node.js backend only. They are not accessible via the public API.

### POST /predict/gpa

**Input:**
```json
{
  "studentId": "clxxx",
  "features": {
    "cgpa": 3.2, "attendanceRate": 0.85, "submissionRate": 0.92,
    "creditsCompleted": 60, "semesterLoad": 18, "failedCourses": 0,
    "engagementScore": 78, "semesterNumber": 5
  }
}
```
**Output:** `{ "predictedGpa": 3.45, "confidence": 0.82, "explanation": [...] }`

### POST /predict/risk

**Input:** Same features as above.  
**Output:** `{ "atRiskScore": 22.5, "atRiskClass": "LOW", "factors": [...] }`

### POST /recommend

**Input:** `{ "studentId": "...", "twinData": { ... } }`  
**Output:** `{ "recommendations": [ { "type": "COURSE", "title": "...", "rationale": "..." } ] }`

---

## 13. MongoDB Backend Modules

The following routes are implemented by this repository under `http://localhost:5000/api`. They use MongoDB ObjectIds and return the common `{ "success": true, "data": ... }` envelope. List responses also include `count` or pagination `meta` where noted.

### 13.1 Semesters

| Method | Path | Purpose |
|---|---|---|
| POST | `/semesters` | Create a semester |
| GET | `/semesters` | List semesters |
| GET | `/semesters/current` | Get the current semester (`404` if none exists) |
| GET | `/semesters/:id` | Get a semester |
| PUT | `/semesters/:id` | Update semester fields |
| DELETE | `/semesters/:id` | Delete a semester |

Creation requires `name`, `academicYear`, `startDate`, `endDate`, `enrollmentStartDate`, and `enrollmentEndDate`. Enrollment dates must be ordered; semester end must follow semester start. `status` is `Planned`, `Current`, or `Completed`. A unique partial index and transactions ensure no more than one current semester. A duplicate name/year returns `409`.

```json
{
  "name": "Fall",
  "academicYear": "2026-2027",
  "startDate": "2026-09-01",
  "endDate": "2026-12-20",
  "enrollmentStartDate": "2026-08-15",
  "enrollmentEndDate": "2026-09-15",
  "status": "Planned"
}
```

### 13.2 Enrollments

| Method | Path | Purpose |
|---|---|---|
| POST | `/enrollments` | Enroll a student |
| GET | `/enrollments` | List enrollments |
| GET | `/enrollments/:id` | Get an enrollment |
| PUT | `/enrollments/:id` | Change status (`Active`, `Withdrawn`, `Completed`) |
| DELETE | `/enrollments/:id` | Withdraw an enrollment |
| GET | `/enrollments/student/:studentId` | List a student's enrollments |
| GET | `/enrollments/course/:courseId` | List a course's enrollments |
| GET | `/enrollments/semester/:semesterId` | List a semester's enrollments |

`POST /enrollments` requires `{ "studentId": "...", "courseId": "...", "semesterId": "...", "enrolledAt": "..." }`; `enrolledAt` is optional and defaults to now. The date must be within the semester enrollment window. Duplicate active enrollments return `409`; inactive courses, full courses, and closed enrollment windows return `422`. Enrollment changes and `Course.enrolledStudents` counter updates run in a MongoDB transaction, so the MongoDB deployment must support transactions (as MongoDB Atlas replica sets do).

### 13.3 Attendance

| Method | Path | Purpose |
|---|---|---|
| POST / GET | `/attendance/sessions` | Create / list sessions |
| GET / PUT / DELETE | `/attendance/sessions/:id` | Read / update / delete a session |
| POST | `/attendance/sessions/:id/records` | Mark one student or bulk mark records |
| PUT | `/attendance/records/:id` | Update one record |
| GET | `/attendance/records` | List/filter records (`studentId`, `sessionId`, `courseId`) |
| GET | `/attendance/history/students/:studentId` | Student history |
| GET | `/attendance/history/courses/:courseId` | Course history |
| GET | `/attendance/summary/:studentId` | Per-course/semester counts and rates |
| GET | `/attendance/reports` | Group report by student; accepts course/semester filters |

A session requires `courseId`, `semesterId`, `sessionDate`, and `title`. Marking accepts either a single record or an array:

```json
[
  { "studentId": "675a1234567890abcdef1234", "status": "PRESENT" },
  { "studentId": "675a1234567890abcdef5678", "status": "ABSENT", "note": "..." }
]
```

Statuses are `PRESENT`, `ABSENT`, `LATE`, and `EXCUSED`. Each marked student must have an active enrollment in the session's course and semester. Attendance rate counts `PRESENT` and `LATE` as attended and excludes `EXCUSED` from its denominator; a rate is `null` when no eligible records exist. Deleting a session transactionally deletes its attendance records.

### 13.4 Examinations and results

| Method | Path | Purpose |
|---|---|---|
| POST / GET | `/examinations` | Create / list exams |
| GET / PUT / DELETE | `/examinations/:id` | Read / update / delete an exam |
| PUT | `/examinations/:id/publish` | Publish results |
| GET | `/examinations/:id/statistics` | Published result statistics |
| POST | `/results` | Create one result |
| POST | `/results/bulk` | Create results for multiple students |
| GET | `/results/examination/:examId` | Read results for a published exam |
| GET | `/results/student/:studentId` | Student's published results |
| GET / PUT | `/results/:id` | Read a published result / update an unpublished result |

An exam requires `courseId`, `semesterId`, `title`, `examDate`, `maxMarks`, and `passingMarks`. Result bodies use `examId`, `studentId`, and numeric `marks` (optional manually-entered `grade`). Marks must be within the exam's range, and each student must be enrolled in that course and semester. Results cannot be edited after publication. Unpublished result reads return `404`. Statistics include count, mean/high/low marks, pass/fail rates, and counts by explicitly entered grade; no letter grade is inferred from marks.

### 13.5 Digital Twin

| Method | Path | Purpose |
|---|---|---|
| GET | `/twin/:studentId` | Full student twin |
| GET | `/twin/:studentId/profile` | Academic profile and progress |
| GET | `/twin/:studentId/courses` | Current active enrollments |
| GET | `/twin/:studentId/performance` | Published results and semester performance |
| GET | `/twin/:studentId/attendance` | Attendance summary |
| GET | `/twin/:studentId/history` | Semester results and historical trend |

GPA/CGPA and degree-completion percentage are `null` when the required grading-point map or program credit requirement is not stored. Risk indicators are deterministic rules over recorded attendance and published results, not ML predictions.

### 13.6 Analytics

| Method | Path | Purpose |
|---|---|---|
| GET | `/analytics/overview` | Student/course/enrollment counts, attendance, distributions |
| GET | `/analytics/enrollments` | Course and semester enrollment distributions |
| GET | `/analytics/attendance` | Attendance counts, rates, session trends, paginated records |
| GET | `/analytics/examinations` | Published examination results and pass/fail performance |
| GET | `/analytics/performance` | Student and semester assessment trends |

Supported filters include `department`, `courseId`, `semesterId`, `studentId`, `from`, and `to` where relevant. Lists accept `page` (default `1`) and `limit` (default `20`, maximum `100`) and include `{ "page", "limit", "total", "totalPages" }` metadata. `averageGpa` is `null` until a grading-point mapping exists.

### 13.7 Recommendations

| Method | Path | Purpose |
|---|---|---|
| GET | `/recommendations/:studentId` | Generate current rule-based recommendations |
| POST | `/recommendations/:studentId/generate` | Explicitly regenerate recommendations |

Each item includes a risk-based priority, evidence-based reason, suggested action, and evidence counts. Generation is on demand and is not persisted; feedback/dismissal endpoints are not available without a recommendation persistence model.

### 13.8 Simulator

`POST /simulator/calculate` accepts a student, optional semester (defaults to the current semester), and a non-empty list of active course enrollments with hypothetical scores from `0` to `100`:

```json
{
  "studentId": "675a1234567890abcdef1234",
  "semesterId": "675a1234567890abcdef5678",
  "scenarios": [
    { "courseId": "675a1234567890abcdef9012", "scorePercent": 82 }
  ]
}
```

The response has `simulated: true`, `persisted: false`, a credit-weighted hypothetical percentage, and a separately labelled actual published-assessment baseline when available. GPA is not inferred. No scenario values are written to academic collections.
