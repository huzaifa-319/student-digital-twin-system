import { useCallback, useEffect, useMemo, useRef, useState, type SubmitEvent } from "react";
import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { PageHead } from "../components/ui/PageHead";
import {
  createAttendanceSession,
  deleteAttendanceSession,
  getAttendanceRecords,
  getAttendanceReport,
  getAttendanceSessions,
  getCourseAttendanceHistory,
  getCourses,
  getEnrollmentsByCourse,
  getSemesters,
  getStudentAttendanceHistory,
  getStudentAttendanceSummary,
  getStudents,
  markSessionAttendance,
  updateAttendanceRecord,
  updateAttendanceSession,
  type ApiAttendanceRecord,
  type ApiAttendanceReportRow,
  type ApiAttendanceSession,
  type ApiCourse,
  type ApiEnrollment,
  type ApiSemester,
  type ApiStudentAttendanceSummary,
  type AttendanceRecordEntryInput,
  type AttendanceStatus,
  type Student as ApiStudent,
} from "../services/api";

type AttendanceTab = "register" | "records" | "reports";
type ReportMode = "course-semester" | "student-history";

type DraftMark = {
  status: AttendanceStatus | "";
  note: string;
};

type SessionModalState =
  | { mode: "create" }
  | { mode: "edit"; session: ApiAttendanceSession; hasRecords: boolean }
  | null;

type AttendanceCounts = {
  present: number;
  absent: number;
  late: number;
  excused: number;
};

const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  "PRESENT",
  "ABSENT",
  "LATE",
  "EXCUSED",
];

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
  EXCUSED: "Excused",
};

const STATUS_SEGMENT_CLASS: Record<AttendanceStatus, string> = {
  PRESENT: "present",
  ABSENT: "absent",
  LATE: "late",
  EXCUSED: "excused",
};

const STATUS_BADGE_TONE: Record<AttendanceStatus, string> = {
  PRESENT: "low",
  ABSENT: "high",
  LATE: "medium",
  EXCUSED: "blue",
};

const utcDateFormatter = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function getRefId(reference: { _id: string } | string | null | undefined): string {
  if (!reference) return "";
  return typeof reference === "string" ? reference : reference._id;
}

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function toDateInputValue(value: string | undefined): string {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

function formatUtcDate(value: string | undefined): string {
  if (!value) return "Date unavailable";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "Date unavailable" : utcDateFormatter.format(parsed);
}

function getLocalTodayInput(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST"
  );
}

function calculateAttendanceRate(counts: Pick<AttendanceCounts, "present" | "absent" | "late">): number | null {
  const denominator = counts.present + counts.absent + counts.late;
  if (denominator <= 0) return null;
  return Math.round(((counts.present + counts.late) / denominator) * 10000) / 100;
}

function formatRate(rate: number | null): string {
  return rate === null ? "—" : `${rate}%`;
}

function countStatuses(statuses: Iterable<AttendanceStatus>): AttendanceCounts {
  const counts: AttendanceCounts = { present: 0, absent: 0, late: 0, excused: 0 };
  for (const status of statuses) {
    if (status === "PRESENT") counts.present += 1;
    else if (status === "ABSENT") counts.absent += 1;
    else if (status === "LATE") counts.late += 1;
    else if (status === "EXCUSED") counts.excused += 1;
  }
  return counts;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

export function AttendancePage() {
  const [activeTab, setActiveTab] = useState<AttendanceTab>("register");
  const [reportMode, setReportMode] = useState<ReportMode>("course-semester");

  // Core reference catalogs from backend
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [semesters, setSemesters] = useState<ApiSemester[]>([]);
  const [students, setStudents] = useState<ApiStudent[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  // Register context selections
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedSemesterId, setSelectedSemesterId] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState("");

  // Register data
  const [sessions, setSessions] = useState<ApiAttendanceSession[]>([]);
  const [enrollments, setEnrollments] = useState<ApiEnrollment[]>([]);
  const [sessionRecords, setSessionRecords] = useState<ApiAttendanceRecord[]>([]);
  const [courseReportRows, setCourseReportRows] = useState<ApiAttendanceReportRow[]>([]);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);
  const [sessionRecordsLoading, setSessionRecordsLoading] = useState(false);
  const [sessionRecordsError, setSessionRecordsError] = useState<string | null>(null);

  // Register search/filter and draft marks
  const [registerSearch, setRegisterSearch] = useState("");
  const [registerStatusFilter, setRegisterStatusFilter] = useState<"ALL" | AttendanceStatus | "UNMARKED">("ALL");
  const [draftMarks, setDraftMarks] = useState<Record<string, DraftMark>>({});

  // Page feedback & mutation states
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageSuccess, setPageSuccess] = useState<string | null>(null);
  const [isSavingAttendance, setIsSavingAttendance] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);

  // Session create/edit modal
  const [sessionModal, setSessionModal] = useState<SessionModalState>(null);
  const [sessionModalCourseId, setSessionModalCourseId] = useState("");
  const [sessionModalSemesterId, setSessionModalSemesterId] = useState("");
  const [sessionModalDate, setSessionModalDate] = useState("");
  const [sessionModalTitle, setSessionModalTitle] = useState("");
  const [sessionModalNotes, setSessionModalNotes] = useState("");
  const [sessionModalError, setSessionModalError] = useState<string | null>(null);
  const [isSubmittingSession, setIsSubmittingSession] = useState(false);

  // Edit single attendance record modal
  const [editingRecord, setEditingRecord] = useState<ApiAttendanceRecord | null>(null);
  const [editRecordStatus, setEditRecordStatus] = useState<AttendanceStatus>("PRESENT");
  const [editRecordNote, setEditRecordNote] = useState("");
  const [editRecordError, setEditRecordError] = useState<string | null>(null);
  const [isUpdatingRecord, setIsUpdatingRecord] = useState(false);

  // All Attendance Records tab state
  const [allRecords, setAllRecords] = useState<ApiAttendanceRecord[]>([]);
  const [allRecordsLoading, setAllRecordsLoading] = useState(false);
  const [allRecordsError, setAllRecordsError] = useState<string | null>(null);
  const [recordsSearch, setRecordsSearch] = useState("");
  const [recordsCourseFilter, setRecordsCourseFilter] = useState("all");
  const [recordsSemesterFilter, setRecordsSemesterFilter] = useState("all");
  const [recordsDateFilter, setRecordsDateFilter] = useState("");
  const [recordsStatusFilter, setRecordsStatusFilter] = useState<"ALL" | AttendanceStatus>("ALL");

  // History & Reports tab state
  const [reportCourseFilter, setReportCourseFilter] = useState("all");
  const [reportSemesterFilter, setReportSemesterFilter] = useState("all");
  const [reportRows, setReportRows] = useState<ApiAttendanceReportRow[]>([]);
  const [courseHistoryRecords, setCourseHistoryRecords] = useState<ApiAttendanceRecord[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const [historyStudentId, setHistoryStudentId] = useState("");
  const [historySemesterFilter, setHistorySemesterFilter] = useState("all");
  const [studentSummaries, setStudentSummaries] = useState<ApiStudentAttendanceSummary[]>([]);
  const [studentHistoryRecords, setStudentHistoryRecords] = useState<ApiAttendanceRecord[]>([]);
  const [studentHistoryLoading, setStudentHistoryLoading] = useState(false);
  const [studentHistoryError, setStudentHistoryError] = useState<string | null>(null);

  // Request sequence & concurrency guards
  const isMounted = useRef(false);
  const optionsRequestSeq = useRef(0);
  const contextRequestSeq = useRef(0);
  const sessionRecordsSeq = useRef(0);
  const allRecordsSeq = useRef(0);
  const reportSeq = useRef(0);
  const studentHistorySeq = useRef(0);
  const saveAttendanceLock = useRef(false);
  const sessionSubmitLock = useRef(false);
  const sessionDeleteLock = useRef(false);
  const recordUpdateLock = useRef(false);

  const coursesById = useMemo(
    () => new Map(courses.map((course) => [course._id, course])),
    [courses],
  );
  const semestersById = useMemo(
    () => new Map(semesters.map((semester) => [semester._id, semester])),
    [semesters],
  );
  const studentsById = useMemo(
    () => new Map(students.map((student) => [student._id, student])),
    [students],
  );

  const resolveCourse = useCallback(
    (courseRef: ApiCourse | string | null | undefined): ApiCourse | null => {
      if (!courseRef) return null;
      if (typeof courseRef === "object") return courseRef;
      return coursesById.get(courseRef) ?? null;
    },
    [coursesById],
  );

  const resolveSemester = useCallback(
    (semesterRef: ApiSemester | string | null | undefined): ApiSemester | null => {
      if (!semesterRef) return null;
      if (typeof semesterRef === "object") return semesterRef;
      return semestersById.get(semesterRef) ?? null;
    },
    [semestersById],
  );

  const resolveStudent = useCallback(
    (
      studentRef: { _id: string; name?: string; studentId?: string } | string | null | undefined,
    ): { _id: string; name: string; studentId: string } | null => {
      if (!studentRef) return null;
      if (typeof studentRef === "string") {
        const matched = studentsById.get(studentRef);
        return matched
          ? { _id: matched._id, name: matched.name, studentId: matched.studentId }
          : null;
      }
      const fallback = studentsById.get(studentRef._id);
      return {
        _id: studentRef._id,
        name: studentRef.name ?? fallback?.name ?? "Student unavailable",
        studentId: studentRef.studentId ?? fallback?.studentId ?? "ID unavailable",
      };
    },
    [studentsById],
  );

  const loadReferenceData = useCallback(async () => {
    const seq = ++optionsRequestSeq.current;
    setOptionsLoading(true);
    setOptionsError(null);

    const [coursesResult, semestersResult, studentsResult] = await Promise.allSettled([
      getCourses(),
      getSemesters(),
      getStudents(),
    ]);

    if (!isMounted.current || optionsRequestSeq.current !== seq) return;

    const errors: string[] = [];
    let loadedCourses: ApiCourse[] = [];
    let loadedSemesters: ApiSemester[] = [];
    let loadedStudents: ApiStudent[] = [];

    if (
      coursesResult.status === "fulfilled" &&
      coursesResult.value.success &&
      Array.isArray(coursesResult.value.data)
    ) {
      loadedCourses = coursesResult.value.data;
      setCourses(loadedCourses);
    } else {
      errors.push(
        coursesResult.status === "rejected"
          ? getErrorMessage(coursesResult.reason, "Unable to load courses.")
          : "The courses API returned an unsuccessful response.",
      );
    }

    if (
      semestersResult.status === "fulfilled" &&
      semestersResult.value.success &&
      Array.isArray(semestersResult.value.data)
    ) {
      loadedSemesters = semestersResult.value.data;
      setSemesters(loadedSemesters);
    } else {
      errors.push(
        semestersResult.status === "rejected"
          ? getErrorMessage(semestersResult.reason, "Unable to load semesters.")
          : "The semesters API returned an unsuccessful response.",
      );
    }

    if (
      studentsResult.status === "fulfilled" &&
      studentsResult.value.success &&
      Array.isArray(studentsResult.value.data)
    ) {
      loadedStudents = studentsResult.value.data;
      setStudents(loadedStudents);
    } else {
      errors.push(
        studentsResult.status === "rejected"
          ? getErrorMessage(studentsResult.reason, "Unable to load students.")
          : "The students API returned an unsuccessful response.",
      );
    }

    setSelectedCourseId((current) => {
      if (current && loadedCourses.some((course) => course._id === current)) return current;
      const activeCourse = loadedCourses.find((course) => course.status === "Active");
      return activeCourse?._id ?? loadedCourses[0]?._id ?? "";
    });

    setSelectedSemesterId((current) => {
      if (current && loadedSemesters.some((semester) => semester._id === current)) return current;
      const currentSemester = loadedSemesters.find((semester) => semester.status === "Current");
      return currentSemester?._id ?? loadedSemesters[0]?._id ?? "";
    });

    setHistoryStudentId((current) => {
      if (current && loadedStudents.some((student) => student._id === current)) return current;
      return loadedStudents[0]?._id ?? "";
    });

    setOptionsError(errors.length ? errors.join(" ") : null);
    setOptionsLoading(false);
  }, []);

  const loadContextData = useCallback(async (courseId: string, semesterId: string) => {
    const seq = ++contextRequestSeq.current;
    if (!courseId || !semesterId) {
      setSessions([]);
      setEnrollments([]);
      setCourseReportRows([]);
      setContextLoading(false);
      setContextError(null);
      return;
    }

    setContextLoading(true);
    setContextError(null);

    const [sessionsRes, enrollmentsRes, reportRes] = await Promise.allSettled([
      getAttendanceSessions({ courseId, semesterId }),
      getEnrollmentsByCourse(courseId),
      getAttendanceReport({ courseId, semesterId }),
    ]);

    if (!isMounted.current || contextRequestSeq.current !== seq) return;

    const errors: string[] = [];

    if (
      sessionsRes.status === "fulfilled" &&
      sessionsRes.value.success &&
      Array.isArray(sessionsRes.value.data)
    ) {
      setSessions(sessionsRes.value.data);
    } else {
      setSessions([]);
      errors.push(
        sessionsRes.status === "rejected"
          ? getErrorMessage(sessionsRes.reason, "Unable to load attendance sessions.")
          : "The attendance sessions API returned an unsuccessful response.",
      );
    }

    if (
      enrollmentsRes.status === "fulfilled" &&
      enrollmentsRes.value.success &&
      Array.isArray(enrollmentsRes.value.data)
    ) {
      setEnrollments(
        enrollmentsRes.value.data.filter(
          (enrollment) => getRefId(enrollment.semester) === semesterId,
        ),
      );
    } else {
      setEnrollments([]);
      errors.push(
        enrollmentsRes.status === "rejected"
          ? getErrorMessage(enrollmentsRes.reason, "Unable to load course enrollments.")
          : "The course enrollments API returned an unsuccessful response.",
      );
    }

    if (
      reportRes.status === "fulfilled" &&
      reportRes.value.success &&
      Array.isArray(reportRes.value.data)
    ) {
      setCourseReportRows(reportRes.value.data);
    } else {
      setCourseReportRows([]);
      errors.push(
        reportRes.status === "rejected"
          ? getErrorMessage(reportRes.reason, "Unable to load prior attendance percentages.")
          : "The attendance report API returned an unsuccessful response.",
      );
    }

    setContextError(errors.length ? errors.join(" ") : null);
    setContextLoading(false);
  }, []);

  const loadSessionRecords = useCallback(async (sessionId: string) => {
    const seq = ++sessionRecordsSeq.current;
    if (!sessionId) {
      setSessionRecords([]);
      setSessionRecordsLoading(false);
      setSessionRecordsError(null);
      return;
    }

    setSessionRecordsLoading(true);
    setSessionRecordsError(null);

    try {
      const response = await getAttendanceRecords({ sessionId });
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("The attendance records API returned an unsuccessful response.");
      }
      if (isMounted.current && sessionRecordsSeq.current === seq) {
        setSessionRecords(response.data);
      }
    } catch (error) {
      if (isMounted.current && sessionRecordsSeq.current === seq) {
        setSessionRecords([]);
        setSessionRecordsError(getErrorMessage(error, "Unable to load session attendance records."));
      }
    } finally {
      if (isMounted.current && sessionRecordsSeq.current === seq) {
        setSessionRecordsLoading(false);
      }
    }
  }, []);

  const loadAllRecords = useCallback(async () => {
    const seq = ++allRecordsSeq.current;
    setAllRecordsLoading(true);
    setAllRecordsError(null);
    try {
      const response = await getAttendanceRecords();
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("The attendance records API returned an unsuccessful response.");
      }
      if (isMounted.current && allRecordsSeq.current === seq) {
        setAllRecords(response.data);
      }
    } catch (error) {
      if (isMounted.current && allRecordsSeq.current === seq) {
        setAllRecords([]);
        setAllRecordsError(getErrorMessage(error, "Unable to load attendance records."));
      }
    } finally {
      if (isMounted.current && allRecordsSeq.current === seq) {
        setAllRecordsLoading(false);
      }
    }
  }, []);

  const loadCourseSemesterReport = useCallback(async (courseId: string, semesterId: string) => {
    const seq = ++reportSeq.current;
    setReportLoading(true);
    setReportError(null);

    const normalizedCourseId = courseId === "all" ? undefined : courseId;
    const normalizedSemesterId = semesterId === "all" ? undefined : semesterId;

    const [reportRes, historyRes] = await Promise.allSettled([
      getAttendanceReport({
        courseId: normalizedCourseId,
        semesterId: normalizedSemesterId,
      }),
      normalizedCourseId
        ? getCourseAttendanceHistory(normalizedCourseId)
        : Promise.resolve(null),
    ]);

    if (!isMounted.current || reportSeq.current !== seq) return;

    const errors: string[] = [];
    if (
      reportRes.status === "fulfilled" &&
      reportRes.value.success &&
      Array.isArray(reportRes.value.data)
    ) {
      setReportRows(reportRes.value.data);
    } else {
      setReportRows([]);
      errors.push(
        reportRes.status === "rejected"
          ? getErrorMessage(reportRes.reason, "Unable to load attendance report.")
          : "The attendance report API returned an unsuccessful response.",
      );
    }

    if (normalizedCourseId) {
      if (
        historyRes.status === "fulfilled" &&
        historyRes.value &&
        historyRes.value.success &&
        Array.isArray(historyRes.value.data)
      ) {
        setCourseHistoryRecords(historyRes.value.data);
      } else {
        setCourseHistoryRecords([]);
        errors.push(
          historyRes.status === "rejected"
            ? getErrorMessage(historyRes.reason, "Unable to load course attendance history.")
            : "The course attendance history API returned an unsuccessful response.",
        );
      }
    } else {
      setCourseHistoryRecords([]);
    }

    setReportError(errors.length ? errors.join(" ") : null);
    setReportLoading(false);
  }, []);

  const loadStudentHistoryData = useCallback(async (studentId: string) => {
    const seq = ++studentHistorySeq.current;
    if (!studentId) {
      setStudentSummaries([]);
      setStudentHistoryRecords([]);
      setStudentHistoryLoading(false);
      setStudentHistoryError(null);
      return;
    }

    setStudentHistoryLoading(true);
    setStudentHistoryError(null);

    const [summaryRes, historyRes] = await Promise.allSettled([
      getStudentAttendanceSummary(studentId),
      getStudentAttendanceHistory(studentId),
    ]);

    if (!isMounted.current || studentHistorySeq.current !== seq) return;

    const errors: string[] = [];
    if (
      summaryRes.status === "fulfilled" &&
      summaryRes.value.success &&
      Array.isArray(summaryRes.value.data)
    ) {
      setStudentSummaries(summaryRes.value.data);
    } else {
      setStudentSummaries([]);
      errors.push(
        summaryRes.status === "rejected"
          ? getErrorMessage(summaryRes.reason, "Unable to load student attendance summary.")
          : "The student attendance summary API returned an unsuccessful response.",
      );
    }

    if (
      historyRes.status === "fulfilled" &&
      historyRes.value.success &&
      Array.isArray(historyRes.value.data)
    ) {
      setStudentHistoryRecords(historyRes.value.data);
    } else {
      setStudentHistoryRecords([]);
      errors.push(
        historyRes.status === "rejected"
          ? getErrorMessage(historyRes.reason, "Unable to load student attendance history.")
          : "The student attendance history API returned an unsuccessful response.",
      );
    }

    setStudentHistoryError(errors.length ? errors.join(" ") : null);
    setStudentHistoryLoading(false);
  }, []);

  useEffect(() => {
    isMounted.current = true;
    void loadReferenceData();
    return () => {
      isMounted.current = false;
      optionsRequestSeq.current += 1;
      contextRequestSeq.current += 1;
      sessionRecordsSeq.current += 1;
      allRecordsSeq.current += 1;
      reportSeq.current += 1;
      studentHistorySeq.current += 1;
    };
  }, [loadReferenceData]);

  useEffect(() => {
    void loadContextData(selectedCourseId, selectedSemesterId);
  }, [selectedCourseId, selectedSemesterId, loadContextData]);

  const visibleSessions = useMemo(() => {
    if (!selectedDate) return sessions;
    return sessions.filter((session) => toDateInputValue(session.sessionDate) === selectedDate);
  }, [sessions, selectedDate]);

  useEffect(() => {
    setSelectedSessionId((current) => {
      if (current && visibleSessions.some((session) => session._id === current)) {
        return current;
      }
      return visibleSessions[0]?._id ?? "";
    });
  }, [visibleSessions]);

  useEffect(() => {
    void loadSessionRecords(selectedSessionId);
  }, [selectedSessionId, loadSessionRecords]);

  useEffect(() => {
    if (activeTab === "records") {
      void loadAllRecords();
    }
  }, [activeTab, loadAllRecords]);

  useEffect(() => {
    if (activeTab === "reports" && reportMode === "course-semester") {
      void loadCourseSemesterReport(reportCourseFilter, reportSemesterFilter);
    }
  }, [activeTab, reportMode, reportCourseFilter, reportSemesterFilter, loadCourseSemesterReport]);

  useEffect(() => {
    if (activeTab === "reports" && reportMode === "student-history") {
      void loadStudentHistoryData(historyStudentId);
    }
  }, [activeTab, reportMode, historyStudentId, loadStudentHistoryData]);

  const activeEnrollments = useMemo(
    () => enrollments.filter((enrollment) => enrollment.status === "Active"),
    [enrollments],
  );
  const nonActiveEnrollmentCount = enrollments.length - activeEnrollments.length;

  const sessionRecordByStudentId = useMemo(() => {
    const map = new Map<string, ApiAttendanceRecord>();
    for (const record of sessionRecords) {
      const studentId = getRefId(record.student);
      if (studentId) map.set(studentId, record);
    }
    return map;
  }, [sessionRecords]);

  // Synchronize draft marks whenever active enrollments or loaded session records change
  useEffect(() => {
    const nextDrafts: Record<string, DraftMark> = {};
    for (const enrollment of activeEnrollments) {
      const studentId = getRefId(enrollment.student);
      if (!studentId) continue;
      const existing = sessionRecordByStudentId.get(studentId);
      nextDrafts[studentId] = existing
        ? { status: existing.status, note: existing.note ?? "" }
        : { status: "", note: "" };
    }
    setDraftMarks(nextDrafts);
  }, [activeEnrollments, sessionRecordByStudentId]);

  const reportByStudentId = useMemo(() => {
    const map = new Map<string, ApiAttendanceReportRow>();
    for (const row of courseReportRows) {
      const studentId = getRefId(row.student);
      if (studentId) map.set(studentId, row);
    }
    return map;
  }, [courseReportRows]);

  const selectedCourse = selectedCourseId ? coursesById.get(selectedCourseId) ?? null : null;
  const selectedSemester = selectedSemesterId ? semestersById.get(selectedSemesterId) ?? null : null;
  const selectedSession = useMemo(
    () => visibleSessions.find((session) => session._id === selectedSessionId) ?? null,
    [visibleSessions, selectedSessionId],
  );

  // Register live statistics (from current register marks)
  const registerMarkedStatuses = useMemo(() => {
    const list: AttendanceStatus[] = [];
    for (const enrollment of activeEnrollments) {
      const studentId = getRefId(enrollment.student);
      const draft = studentId ? draftMarks[studentId] : undefined;
      if (draft?.status) list.push(draft.status);
    }
    return list;
  }, [activeEnrollments, draftMarks]);

  const registerCounts = useMemo(
    () => countStatuses(registerMarkedStatuses),
    [registerMarkedStatuses],
  );
  const registerRate = useMemo(
    () => calculateAttendanceRate(registerCounts),
    [registerCounts],
  );

  const filteredEnrollments = useMemo(() => {
    const normalizedQuery = registerSearch.trim().toLowerCase();
    return activeEnrollments.filter((enrollment) => {
      const student = resolveStudent(enrollment.student);
      const studentId = getRefId(enrollment.student);
      const draft = studentId ? draftMarks[studentId] : undefined;
      const searchTarget = `${student?.name ?? ""} ${student?.studentId ?? ""}`.toLowerCase();
      if (normalizedQuery && !searchTarget.includes(normalizedQuery)) return false;

      if (registerStatusFilter === "UNMARKED") {
        return !draft?.status;
      }
      if (registerStatusFilter !== "ALL") {
        return draft?.status === registerStatusFilter;
      }
      return true;
    });
  }, [activeEnrollments, draftMarks, registerSearch, registerStatusFilter, resolveStudent]);

  // All Records filtering and statistics
  const filteredAllRecords = useMemo(() => {
    const normalizedQuery = recordsSearch.trim().toLowerCase();
    return allRecords.filter((record) => {
      const student = resolveStudent(record.student);
      const session =
        typeof record.session === "object" && record.session ? record.session : null;
      const courseId = getRefId(session?.course);
      const semesterId = getRefId(session?.semester);
      const sessionDate = toDateInputValue(session?.sessionDate);

      const searchTarget = `${student?.name ?? ""} ${student?.studentId ?? ""}`.toLowerCase();
      if (normalizedQuery && !searchTarget.includes(normalizedQuery)) return false;
      if (recordsCourseFilter !== "all" && courseId !== recordsCourseFilter) return false;
      if (recordsSemesterFilter !== "all" && semesterId !== recordsSemesterFilter) return false;
      if (recordsDateFilter && sessionDate !== recordsDateFilter) return false;
      if (recordsStatusFilter !== "ALL" && record.status !== recordsStatusFilter) return false;
      return true;
    });
  }, [
    allRecords,
    recordsSearch,
    recordsCourseFilter,
    recordsSemesterFilter,
    recordsDateFilter,
    recordsStatusFilter,
    resolveStudent,
  ]);

  const filteredRecordsCounts = useMemo(
    () => countStatuses(filteredAllRecords.map((record) => record.status)),
    [filteredAllRecords],
  );
  const filteredRecordsRate = useMemo(
    () => calculateAttendanceRate(filteredRecordsCounts),
    [filteredRecordsCounts],
  );

  // Filtered Course History & Student History by Semester
  const filteredCourseHistory = useMemo(() => {
    if (reportSemesterFilter === "all") return courseHistoryRecords;
    return courseHistoryRecords.filter((record) => {
      const session =
        typeof record.session === "object" && record.session ? record.session : null;
      return getRefId(session?.semester) === reportSemesterFilter;
    });
  }, [courseHistoryRecords, reportSemesterFilter]);

  const filteredStudentSummaries = useMemo(() => {
    if (historySemesterFilter === "all") return studentSummaries;
    return studentSummaries.filter(
      (summary) => getRefId(summary.semester) === historySemesterFilter,
    );
  }, [studentSummaries, historySemesterFilter]);

  const filteredStudentHistory = useMemo(() => {
    if (historySemesterFilter === "all") return studentHistoryRecords;
    return studentHistoryRecords.filter((record) => {
      const session =
        typeof record.session === "object" && record.session ? record.session : null;
      return getRefId(session?.semester) === historySemesterFilter;
    });
  }, [studentHistoryRecords, historySemesterFilter]);

  const updateDraftStatus = (studentId: string, status: AttendanceStatus) => {
    setPageError(null);
    setPageSuccess(null);
    setDraftMarks((current) => ({
      ...current,
      [studentId]: {
        status,
        note: current[studentId]?.note ?? "",
      },
    }));
  };

  const updateDraftNote = (studentId: string, note: string) => {
    setPageError(null);
    setPageSuccess(null);
    setDraftMarks((current) => ({
      ...current,
      [studentId]: {
        status: current[studentId]?.status ?? "",
        note,
      },
    }));
  };

  const markAllPresent = () => {
    if (!selectedSession || activeEnrollments.length === 0 || isSavingAttendance) return;
    setPageError(null);
    setPageSuccess(null);
    setDraftMarks((current) => {
      const next: Record<string, DraftMark> = { ...current };
      for (const enrollment of activeEnrollments) {
        const studentId = getRefId(enrollment.student);
        if (!studentId) continue;
        next[studentId] = {
          status: "PRESENT",
          note: current[studentId]?.note ?? "",
        };
      }
      return next;
    });
  };

  const handleSaveAttendance = async () => {
    if (saveAttendanceLock.current) return;
    setPageError(null);
    setPageSuccess(null);

    if (!selectedCourseId || !selectedSemesterId) {
      setPageError("Select a course and semester before saving attendance.");
      return;
    }
    if (!selectedSession) {
      setPageError("Select or create an attendance session before saving attendance.");
      return;
    }
    if (activeEnrollments.length === 0) {
      setPageError("There are no actively enrolled students for the selected course and semester.");
      return;
    }

    const entries: AttendanceRecordEntryInput[] = [];
    for (const enrollment of activeEnrollments) {
      const studentId = getRefId(enrollment.student);
      if (!studentId) continue;
      const draft = draftMarks[studentId];
      if (!draft || !draft.status) continue;
      entries.push({
        studentId,
        status: draft.status,
        note: draft.note.trim(),
      });
    }

    if (entries.length === 0) {
      setPageError("Mark at least one student's attendance status before saving.");
      return;
    }

    saveAttendanceLock.current = true;
    setIsSavingAttendance(true);
    try {
      const response = await markSessionAttendance(selectedSession._id, entries);
      if (!response || !response.success || !response.data) {
        throw new Error("The attendance save request did not succeed.");
      }

      const { saved, updated } = response.data;
      if (isMounted.current) {
        setPageSuccess(
          `Attendance saved for "${selectedSession.title}" (${saved} recorded, ${updated} updated).`,
        );
      }
      await Promise.all([
        loadSessionRecords(selectedSession._id),
        loadContextData(selectedCourseId, selectedSemesterId),
      ]);
    } catch (error) {
      if (isMounted.current) {
        setPageError(getErrorMessage(error, "Unable to save attendance."));
      }
    } finally {
      saveAttendanceLock.current = false;
      if (isMounted.current) setIsSavingAttendance(false);
    }
  };

  const defaultModalDateForSemester = useCallback(
    (semesterId: string, preferredDate: string): string => {
      const semester = semestersById.get(semesterId);
      const today = getLocalTodayInput();
      const candidate = preferredDate || today;
      if (!semester) return candidate;
      const start = toDateInputValue(semester.startDate);
      const end = toDateInputValue(semester.endDate);
      if (start && end) {
        if (candidate >= start && candidate <= end) return candidate;
        return start;
      }
      return candidate;
    },
    [semestersById],
  );

  const openCreateSessionModal = () => {
    const initialCourseId = selectedCourseId || courses[0]?._id || "";
    const initialSemesterId = selectedSemesterId || semesters[0]?._id || "";
    setSessionModalError(null);
    setSessionModalCourseId(initialCourseId);
    setSessionModalSemesterId(initialSemesterId);
    setSessionModalDate(defaultModalDateForSemester(initialSemesterId, selectedDate));
    setSessionModalTitle("");
    setSessionModalNotes("");
    setSessionModal({ mode: "create" });
  };

  const openEditSessionModal = (session: ApiAttendanceSession) => {
    setSessionModalError(null);
    setSessionModalCourseId(getRefId(session.course));
    setSessionModalSemesterId(getRefId(session.semester));
    setSessionModalDate(toDateInputValue(session.sessionDate));
    setSessionModalTitle(session.title);
    setSessionModalNotes(session.notes ?? "");
    setSessionModal({
      mode: "edit",
      session,
      hasRecords: sessionRecords.length > 0,
    });
  };

  const closeSessionModal = () => {
    if (isSubmittingSession) return;
    setSessionModal(null);
    setSessionModalError(null);
  };

  const handleSaveSession = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sessionSubmitLock.current || !sessionModal) return;

    const trimmedTitle = sessionModalTitle.trim();
    const trimmedNotes = sessionModalNotes.trim();
    if (!sessionModalCourseId || !sessionModalSemesterId || !sessionModalDate || !trimmedTitle) {
      setSessionModalError("Course, semester, session date, and session title are required.");
      return;
    }
    if (!isValidDateString(sessionModalDate)) {
      setSessionModalError("Enter a valid session date.");
      return;
    }

    const semester = semestersById.get(sessionModalSemesterId);
    if (semester) {
      const start = toDateInputValue(semester.startDate);
      const end = toDateInputValue(semester.endDate);
      if (start && end && (sessionModalDate < start || sessionModalDate > end)) {
        setSessionModalError(
          `Session date must fall within ${semester.name} ${semester.academicYear} (${formatUtcDate(semester.startDate)} – ${formatUtcDate(semester.endDate)}).`,
        );
        return;
      }
    }

    sessionSubmitLock.current = true;
    setIsSubmittingSession(true);
    setSessionModalError(null);
    setPageError(null);
    setPageSuccess(null);

    try {
      if (sessionModal.mode === "create") {
        const response = await createAttendanceSession({
          courseId: sessionModalCourseId,
          semesterId: sessionModalSemesterId,
          sessionDate: sessionModalDate,
          title: trimmedTitle,
          notes: trimmedNotes,
        });
        if (!response || !response.success || !response.data) {
          throw new Error(response?.message || "Unable to create attendance session.");
        }
        const createdSession = response.data;
        if (isMounted.current) {
          setSessionModal(null);
          setSelectedCourseId(sessionModalCourseId);
          setSelectedSemesterId(sessionModalSemesterId);
          if (selectedDate && selectedDate !== sessionModalDate) {
            setSelectedDate(sessionModalDate);
          }
          setSelectedSessionId(createdSession._id);
          setPageSuccess(response.message || "Attendance session created successfully.");
        }
        await loadContextData(sessionModalCourseId, sessionModalSemesterId);
      } else {
        const updatePayload = sessionModal.hasRecords
          ? { title: trimmedTitle, notes: trimmedNotes }
          : {
              courseId: sessionModalCourseId,
              semesterId: sessionModalSemesterId,
              sessionDate: sessionModalDate,
              title: trimmedTitle,
              notes: trimmedNotes,
            };
        const response = await updateAttendanceSession(sessionModal.session._id, updatePayload);
        if (!response || !response.success || !response.data) {
          throw new Error(response?.message || "Unable to update attendance session.");
        }
        if (isMounted.current) {
          setSessionModal(null);
          setSelectedCourseId(sessionModalCourseId);
          setSelectedSemesterId(sessionModalSemesterId);
          if (selectedDate && selectedDate !== sessionModalDate) {
            setSelectedDate(sessionModalDate);
          }
          setSelectedSessionId(sessionModal.session._id);
          setPageSuccess(response.message || "Attendance session updated successfully.");
        }
        await loadContextData(sessionModalCourseId, sessionModalSemesterId);
      }
    } catch (error) {
      if (isMounted.current) {
        setSessionModalError(getErrorMessage(error, "Unable to save attendance session."));
      }
    } finally {
      sessionSubmitLock.current = false;
      if (isMounted.current) setIsSubmittingSession(false);
    }
  };

  const handleDeleteSession = async (session: ApiAttendanceSession) => {
    if (sessionDeleteLock.current) return;
    const confirmed = window.confirm(
      `Delete session "${session.title}" (${formatUtcDate(session.sessionDate)})? All attendance records linked to this session will also be deleted.`,
    );
    if (!confirmed) return;

    sessionDeleteLock.current = true;
    setDeletingSessionId(session._id);
    setPageError(null);
    setPageSuccess(null);

    try {
      const response = await deleteAttendanceSession(session._id);
      if (!response || !response.success) {
        throw new Error(response?.message || "Unable to delete attendance session.");
      }
      if (isMounted.current) {
        setPageSuccess(response.message || "Attendance session deleted successfully.");
        setSelectedSessionId("");
      }
      await loadContextData(selectedCourseId, selectedSemesterId);
      if (activeTab === "records") {
        await loadAllRecords();
      }
    } catch (error) {
      if (isMounted.current) {
        setPageError(getErrorMessage(error, "Unable to delete attendance session."));
      }
    } finally {
      sessionDeleteLock.current = false;
      if (isMounted.current) setDeletingSessionId(null);
    }
  };

  const openEditRecordModal = (record: ApiAttendanceRecord) => {
    setEditRecordError(null);
    setEditRecordStatus(record.status);
    setEditRecordNote(record.note ?? "");
    setEditingRecord(record);
  };

  const closeEditRecordModal = () => {
    if (isUpdatingRecord) return;
    setEditingRecord(null);
    setEditRecordError(null);
  };

  const handleUpdateRecord = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (recordUpdateLock.current || !editingRecord) return;

    recordUpdateLock.current = true;
    setIsUpdatingRecord(true);
    setEditRecordError(null);
    setPageError(null);
    setPageSuccess(null);

    try {
      const nextNote = editRecordNote.trim();
      const response = await updateAttendanceRecord(editingRecord._id, {
        status: editRecordStatus,
        note: nextNote,
      });
      if (!response || !response.success || !response.data) {
        throw new Error(response?.message || "Unable to update attendance record.");
      }

      const updatedStatus = response.data.status;
      const updatedNote = response.data.note ?? "";
      const recordId = editingRecord._id;

      const patchRecords = (records: ApiAttendanceRecord[]) =>
        records.map((record) =>
          record._id === recordId
            ? { ...record, status: updatedStatus, note: updatedNote }
            : record,
        );

      if (isMounted.current) {
        setSessionRecords(patchRecords);
        setAllRecords(patchRecords);
        setCourseHistoryRecords(patchRecords);
        setStudentHistoryRecords(patchRecords);
        setEditingRecord(null);
        setPageSuccess(response.message || "Attendance record updated successfully.");
      }

      if (selectedCourseId && selectedSemesterId) {
        void loadContextData(selectedCourseId, selectedSemesterId);
      }
      if (activeTab === "reports") {
        if (reportMode === "course-semester") {
          void loadCourseSemesterReport(reportCourseFilter, reportSemesterFilter);
        } else if (historyStudentId) {
          void loadStudentHistoryData(historyStudentId);
        }
      }
    } catch (error) {
      if (isMounted.current) {
        setEditRecordError(getErrorMessage(error, "Unable to update attendance record."));
      }
    } finally {
      recordUpdateLock.current = false;
      if (isMounted.current) setIsUpdatingRecord(false);
    }
  };

  const openReportsView = () => {
    setReportCourseFilter(selectedCourseId || "all");
    setReportSemesterFilter(selectedSemesterId || "all");
    setReportMode("course-semester");
    setActiveTab("reports");
  };

  const editingRecordStudent = editingRecord ? resolveStudent(editingRecord.student) : null;
  const editingRecordSession =
    editingRecord && typeof editingRecord.session === "object" && editingRecord.session
      ? editingRecord.session
      : null;
  const editingRecordCourse = editingRecordSession
    ? resolveCourse(editingRecordSession.course)
    : null;

  return (
    <>
      <PageHead title="Attendance" sub="Record and monitor daily student attendance.">
        <Button icon="download" secondary onClick={openReportsView}>
          Attendance report
        </Button>
        <Button icon="plus" secondary onClick={openCreateSessionModal}>
          New session
        </Button>
        {activeTab === "register" && (
          <button
            type="button"
            className="btn attendance-btn"
            disabled={
              isSavingAttendance ||
              contextLoading ||
              !selectedSession ||
              activeEnrollments.length === 0
            }
            onClick={() => void handleSaveAttendance()}
          >
            <Icon name="check" size={16} />{" "}
            {isSavingAttendance ? "Saving..." : "Save attendance"}
          </button>
        )}
      </PageHead>

      <div className="attendance-tabs" role="tablist" aria-label="Attendance views">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "register"}
          className={activeTab === "register" ? "active" : ""}
          onClick={() => setActiveTab("register")}
        >
          Attendance register
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "records"}
          className={activeTab === "records" ? "active" : ""}
          onClick={() => setActiveTab("records")}
        >
          Attendance records
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "reports"}
          className={activeTab === "reports" ? "active" : ""}
          onClick={() => setActiveTab("reports")}
        >
          History & reports
        </button>
      </div>

      {pageSuccess && (
        <div className="attendance-success" role="status">
          <span>{pageSuccess}</span>
          <button
            type="button"
            className="attendance-link-btn"
            onClick={() => setPageSuccess(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {pageError && (
        <div className="attendance-alert" role="alert">
          <span>{pageError}</span>
          <button
            type="button"
            className="attendance-link-btn"
            onClick={() => setPageError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {optionsError && (
        <div className="attendance-alert" role="alert">
          <span>Unable to load courses, semesters, or students: {optionsError}</span>
          <Button type="button" secondary onClick={() => void loadReferenceData()}>
            Retry
          </Button>
        </div>
      )}

      {activeTab === "register" && (
        <>
          <div className="stats-strip card">
            <div>
              <small>Enrolled students</small>
              <b>{contextLoading || optionsLoading ? "—" : activeEnrollments.length}</b>
            </div>
            <div>
              <small>Present</small>
              <b>{contextLoading || sessionRecordsLoading ? "—" : registerCounts.present}</b>
            </div>
            <div>
              <small>Absent</small>
              <b>{contextLoading || sessionRecordsLoading ? "—" : registerCounts.absent}</b>
            </div>
            <div>
              <small>
                Late{registerCounts.excused > 0 ? ` (${registerCounts.excused} excused)` : ""}
              </small>
              <b>{contextLoading || sessionRecordsLoading ? "—" : registerCounts.late}</b>
            </div>
          </div>

          {contextError && (
            <div className="attendance-alert" role="alert">
              <span>{contextError}</span>
              <Button
                type="button"
                secondary
                onClick={() => void loadContextData(selectedCourseId, selectedSemesterId)}
              >
                Retry
              </Button>
            </div>
          )}

          {sessionRecordsError && (
            <div className="attendance-alert" role="alert">
              <span>{sessionRecordsError}</span>
              <Button
                type="button"
                secondary
                onClick={() => void loadSessionRecords(selectedSessionId)}
              >
                Retry
              </Button>
            </div>
          )}

          <div className="class-selector card">
            <div className="attendance-selector-fields">
              <label>
                Course
                <select
                  aria-label="Course"
                  value={selectedCourseId}
                  disabled={optionsLoading || courses.length === 0}
                  onChange={(event) => {
                    setSelectedCourseId(event.target.value);
                    setSelectedSessionId("");
                    setPageError(null);
                    setPageSuccess(null);
                  }}
                >
                  {courses.length === 0 ? (
                    <option value="">No courses available</option>
                  ) : (
                    courses.map((course) => (
                      <option key={course._id} value={course._id}>
                        {course.courseCode} · {course.courseName}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <label>
                Semester
                <select
                  aria-label="Semester"
                  value={selectedSemesterId}
                  disabled={optionsLoading || semesters.length === 0}
                  onChange={(event) => {
                    setSelectedSemesterId(event.target.value);
                    setSelectedSessionId("");
                    setPageError(null);
                    setPageSuccess(null);
                  }}
                >
                  {semesters.length === 0 ? (
                    <option value="">No semesters available</option>
                  ) : (
                    semesters.map((semester) => (
                      <option key={semester._id} value={semester._id}>
                        {semester.name} · {semester.academicYear}
                        {semester.status === "Current" ? " (Current)" : ""}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <label>
                Attendance date
                <div className="attendance-date-field">
                  <input
                    aria-label="Attendance date"
                    type="date"
                    value={selectedDate}
                    onChange={(event) => {
                      setSelectedDate(event.target.value);
                      setPageError(null);
                    }}
                  />
                  {selectedDate && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setSelectedDate("")}
                    >
                      All dates
                    </button>
                  )}
                </div>
              </label>

              <label>
                Session
                <div className="attendance-session-field">
                  <select
                    aria-label="Attendance session"
                    value={selectedSessionId}
                    disabled={contextLoading || visibleSessions.length === 0}
                    onChange={(event) => {
                      setSelectedSessionId(event.target.value);
                      setPageError(null);
                      setPageSuccess(null);
                    }}
                  >
                    {visibleSessions.length === 0 ? (
                      <option value="">No matching sessions</option>
                    ) : (
                      visibleSessions.map((session) => (
                        <option key={session._id} value={session._id}>
                          {session.title} · {formatUtcDate(session.sessionDate)}
                        </option>
                      ))
                    )}
                  </select>
                  {selectedSession && (
                    <div className="action-icons">
                      <button
                        type="button"
                        aria-label={`Edit session ${selectedSession.title}`}
                        title="Edit selected session"
                        onClick={() => openEditSessionModal(selectedSession)}
                      >
                        <Icon name="edit" size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete session ${selectedSession.title}`}
                        title="Delete selected session"
                        disabled={deletingSessionId === selectedSession._id}
                        onClick={() => void handleDeleteSession(selectedSession)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </label>
            </div>

            <div className="attendance-rate-box">
              <span>Class attendance</span>
              <strong>{formatRate(registerRate)}</strong>
              <small>
                {registerMarkedStatuses.length} of {activeEnrollments.length} marked
              </small>
            </div>
          </div>

          {!contextLoading && selectedCourseId && selectedSemesterId && visibleSessions.length === 0 && (
            <div className="attendance-alert" role="status">
              <span>
                {sessions.length > 0 && selectedDate
                  ? `No attendance session found on ${formatUtcDate(selectedDate)} (${sessions.length} session(s) exist on other dates).`
                  : "No attendance session exists for this course and semester yet. Create one to record attendance."}
              </span>
              <div className="head-actions">
                {sessions.length > 0 && selectedDate && (
                  <Button type="button" secondary onClick={() => setSelectedDate("")}>
                    Show all sessions
                  </Button>
                )}
                <Button type="button" icon="plus" onClick={openCreateSessionModal}>
                  Create session
                </Button>
              </div>
            </div>
          )}

          <div className="card table-card">
            <div className="table-toolbar attendance-toolbar">
              <div>
                <h3>Attendance register</h3>
                <p>
                  {activeEnrollments.length} active enrolled student(s)
                  {nonActiveEnrollmentCount > 0
                    ? ` · ${nonActiveEnrollmentCount} non-active excluded`
                    : ""}
                  {selectedSession
                    ? ` · ${selectedSession.title} (${formatUtcDate(selectedSession.sessionDate)})`
                    : ""}
                </p>
              </div>
              <div className="search-field">
                <Icon name="search" size={17} />
                <input
                  aria-label="Search student name or ID"
                  placeholder="Search student name or ID..."
                  value={registerSearch}
                  onChange={(event) => setRegisterSearch(event.target.value)}
                />
              </div>
              <select
                aria-label="Filter register by status"
                value={registerStatusFilter}
                onChange={(event) =>
                  setRegisterStatusFilter(event.target.value as "ALL" | AttendanceStatus | "UNMARKED")
                }
              >
                <option value="ALL">All statuses</option>
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="EXCUSED">Excused</option>
                <option value="UNMARKED">Unmarked</option>
              </select>
              <button
                type="button"
                className="btn btn-secondary attendance-btn"
                disabled={!selectedSession || activeEnrollments.length === 0 || isSavingAttendance}
                onClick={markAllPresent}
              >
                Mark all present
              </button>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course & Date</th>
                    <th>Previous attendance</th>
                    <th>Status</th>
                    <th>Note</th>
                    <th>Record</th>
                  </tr>
                </thead>
                <tbody>
                  {optionsLoading || contextLoading || sessionRecordsLoading ? (
                    <tr>
                      <td colSpan={6} className="attendance-table-message" role="status">
                        Loading attendance register...
                      </td>
                    </tr>
                  ) : !selectedCourseId || !selectedSemesterId ? (
                    <tr>
                      <td colSpan={6} className="attendance-table-message">
                        Select a course and semester to view enrolled students.
                      </td>
                    </tr>
                  ) : activeEnrollments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="attendance-table-message">
                        No students with an Active enrollment were found for{" "}
                        {selectedCourse?.courseCode ?? "this course"} in{" "}
                        {selectedSemester
                          ? `${selectedSemester.name} ${selectedSemester.academicYear}`
                          : "this semester"}
                        .
                      </td>
                    </tr>
                  ) : filteredEnrollments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="attendance-table-message">
                        No enrolled students match your current search or status filter.
                      </td>
                    </tr>
                  ) : (
                    filteredEnrollments.map((enrollment) => {
                      const student = resolveStudent(enrollment.student);
                      const studentId = getRefId(enrollment.student);
                      const savedRecord = sessionRecordByStudentId.get(studentId);
                      const priorSummary = reportByStudentId.get(studentId);
                      const priorApplicable = priorSummary
                        ? priorSummary.present + priorSummary.absent + priorSummary.late
                        : 0;
                      const priorAttended = priorSummary
                        ? priorSummary.present + priorSummary.late
                        : 0;
                      const draft = draftMarks[studentId] ?? { status: "", note: "" };
                      const isDirty = savedRecord
                        ? draft.status !== savedRecord.status ||
                          draft.note.trim() !== (savedRecord.note ?? "").trim()
                        : draft.status !== "" || draft.note.trim() !== "";

                      return (
                        <tr key={enrollment._id}>
                          <td>
                            <div className="person">
                              <Avatar
                                initials={getInitials(student?.name ?? "ST")}
                                color="#2563eb"
                                small
                              />
                              <div>
                                <b>{student?.name ?? "Student unavailable"}</b>
                                <small>{student?.studentId ?? "ID unavailable"}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="attendance-meta">
                              <b>{selectedCourse?.courseCode ?? "—"}</b>
                              <small>
                                {selectedSession
                                  ? formatUtcDate(selectedSession.sessionDate)
                                  : selectedDate
                                    ? formatUtcDate(selectedDate)
                                    : "Select session"}
                              </small>
                            </div>
                          </td>
                          <td>
                            <div className="attendance-meta">
                              <b>{formatRate(priorSummary?.attendanceRate ?? null)}</b>
                              <small>
                                {priorSummary
                                  ? `${priorAttended}/${priorApplicable} applicable${
                                      priorSummary.excused > 0
                                        ? ` · ${priorSummary.excused} excused`
                                        : ""
                                    }`
                                  : "No prior records"}
                              </small>
                            </div>
                          </td>
                          <td>
                            <div
                              className="segment"
                              role="group"
                              aria-label={`Attendance status for ${student?.name ?? "student"}`}
                            >
                              {ATTENDANCE_STATUSES.map((status) => (
                                <button
                                  key={status}
                                  type="button"
                                  disabled={!selectedSession || isSavingAttendance}
                                  aria-pressed={draft.status === status}
                                  className={
                                    draft.status === status
                                      ? `on ${STATUS_SEGMENT_CLASS[status]}`
                                      : ""
                                  }
                                  onClick={() => updateDraftStatus(studentId, status)}
                                >
                                  {STATUS_LABELS[status]}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td>
                            <input
                              className="note-input attendance-note-input"
                              aria-label={`Note for ${student?.name ?? "student"}`}
                              placeholder="Add a note..."
                              disabled={!selectedSession || isSavingAttendance}
                              value={draft.note}
                              onChange={(event) => updateDraftNote(studentId, event.target.value)}
                            />
                          </td>
                          <td>
                            <div className="action-icons">
                              {savedRecord ? (
                                <>
                                  <Badge tone={isDirty ? "medium" : STATUS_BADGE_TONE[savedRecord.status]}>
                                    {isDirty ? "Modified" : "Saved"}
                                  </Badge>
                                  <button
                                    type="button"
                                    aria-label={`Edit saved record for ${student?.name ?? "student"}`}
                                    title="Edit saved attendance record"
                                    onClick={() => openEditRecordModal(savedRecord)}
                                  >
                                    <Icon name="edit" size={16} />
                                  </button>
                                </>
                              ) : (
                                <span className="attendance-meta">
                                  <small>{draft.status ? "Unsaved" : "Unmarked"}</small>
                                </span>
                              )}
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
        </>
      )}

      {activeTab === "records" && (
        <>
          <div className="stats-strip card">
            <div>
              <small>Filtered records</small>
              <b>{allRecordsLoading ? "—" : filteredAllRecords.length}</b>
            </div>
            <div>
              <small>Present</small>
              <b>{allRecordsLoading ? "—" : filteredRecordsCounts.present}</b>
            </div>
            <div>
              <small>Absent</small>
              <b>{allRecordsLoading ? "—" : filteredRecordsCounts.absent}</b>
            </div>
            <div>
              <small>
                Attendance rate
                {filteredRecordsCounts.late > 0 ? ` (${filteredRecordsCounts.late} late)` : ""}
              </small>
              <b>{allRecordsLoading ? "—" : formatRate(filteredRecordsRate)}</b>
            </div>
          </div>

          {allRecordsError && (
            <div className="attendance-alert" role="alert">
              <span>{allRecordsError}</span>
              <Button type="button" secondary onClick={() => void loadAllRecords()}>
                Retry
              </Button>
            </div>
          )}

          <div className="card table-card">
            <div className="table-toolbar attendance-toolbar">
              <div className="search-field">
                <Icon name="search" size={17} />
                <input
                  aria-label="Search attendance records by student name or ID"
                  placeholder="Search student name or ID..."
                  value={recordsSearch}
                  onChange={(event) => setRecordsSearch(event.target.value)}
                />
              </div>
              <select
                aria-label="Filter records by course"
                value={recordsCourseFilter}
                onChange={(event) => setRecordsCourseFilter(event.target.value)}
              >
                <option value="all">All courses</option>
                {courses.map((course) => (
                  <option key={course._id} value={course._id}>
                    {course.courseCode} · {course.courseName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter records by semester"
                value={recordsSemesterFilter}
                onChange={(event) => setRecordsSemesterFilter(event.target.value)}
              >
                <option value="all">All semesters</option>
                {semesters.map((semester) => (
                  <option key={semester._id} value={semester._id}>
                    {semester.name} {semester.academicYear}
                  </option>
                ))}
              </select>
              <input
                aria-label="Filter records by date"
                type="date"
                value={recordsDateFilter}
                onChange={(event) => setRecordsDateFilter(event.target.value)}
              />
              {recordsDateFilter && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRecordsDateFilter("")}
                >
                  Clear date
                </button>
              )}
              <select
                aria-label="Filter records by status"
                value={recordsStatusFilter}
                onChange={(event) =>
                  setRecordsStatusFilter(event.target.value as "ALL" | AttendanceStatus)
                }
              >
                <option value="ALL">All statuses</option>
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="EXCUSED">Excused</option>
              </select>
              <Button type="button" secondary onClick={() => void loadAllRecords()}>
                Refresh
              </Button>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course</th>
                    <th>Semester</th>
                    <th>Session & Date</th>
                    <th>Status</th>
                    <th>Note</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {allRecordsLoading ? (
                    <tr>
                      <td colSpan={7} className="attendance-table-message" role="status">
                        Loading attendance records...
                      </td>
                    </tr>
                  ) : allRecordsError && allRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="attendance-table-message">
                        Attendance records are unavailable until the request succeeds.
                      </td>
                    </tr>
                  ) : filteredAllRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="attendance-table-message">
                        {allRecords.length === 0
                          ? "No attendance records have been saved yet."
                          : "No attendance records match your search and filters."}
                      </td>
                    </tr>
                  ) : (
                    filteredAllRecords.map((record) => {
                      const student = resolveStudent(record.student);
                      const session =
                        typeof record.session === "object" && record.session ? record.session : null;
                      const course = resolveCourse(session?.course);
                      const semester = resolveSemester(session?.semester);

                      return (
                        <tr key={record._id}>
                          <td>
                            <div className="person">
                              <Avatar
                                initials={getInitials(student?.name ?? "ST")}
                                color="#2563eb"
                                small
                              />
                              <div>
                                <b>{student?.name ?? "Student unavailable"}</b>
                                <small>{student?.studentId ?? "ID unavailable"}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="attendance-meta">
                              <b>{course?.courseCode ?? "Course unavailable"}</b>
                              <small>{course?.courseName ?? ""}</small>
                            </div>
                          </td>
                          <td>
                            {semester
                              ? `${semester.name} ${semester.academicYear}`
                              : "Semester unavailable"}
                          </td>
                          <td>
                            <div className="attendance-meta">
                              <b>{session?.title ?? "Session unavailable"}</b>
                              <small>{formatUtcDate(session?.sessionDate)}</small>
                            </div>
                          </td>
                          <td>
                            <Badge tone={STATUS_BADGE_TONE[record.status]}>
                              {STATUS_LABELS[record.status]}
                            </Badge>
                          </td>
                          <td>{record.note?.trim() || "—"}</td>
                          <td>
                            <div className="action-icons">
                              <button
                                type="button"
                                aria-label={`Edit attendance for ${student?.name ?? "student"}`}
                                onClick={() => openEditRecordModal(record)}
                              >
                                <Icon name="edit" size={16} />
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
        </>
      )}

      {activeTab === "reports" && (
        <div className="attendance-history-grid">
          <div className="card table-card">
            <div className="table-toolbar attendance-toolbar">
              <div>
                <h3>Attendance history & reports</h3>
                <p>Inspect aggregated rates and historical attendance records from MongoDB.</p>
              </div>
              <div className="segment" role="group" aria-label="Report view mode">
                <button
                  type="button"
                  className={reportMode === "course-semester" ? "on excused" : ""}
                  onClick={() => setReportMode("course-semester")}
                >
                  Course & semester report
                </button>
                <button
                  type="button"
                  className={reportMode === "student-history" ? "on excused" : ""}
                  onClick={() => setReportMode("student-history")}
                >
                  Student history
                </button>
              </div>
            </div>

            {reportMode === "course-semester" ? (
              <div className="table-toolbar attendance-toolbar">
                <select
                  aria-label="Report course filter"
                  value={reportCourseFilter}
                  onChange={(event) => setReportCourseFilter(event.target.value)}
                >
                  <option value="all">All courses</option>
                  {courses.map((course) => (
                    <option key={course._id} value={course._id}>
                      {course.courseCode} · {course.courseName}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Report semester filter"
                  value={reportSemesterFilter}
                  onChange={(event) => setReportSemesterFilter(event.target.value)}
                >
                  <option value="all">All semesters</option>
                  {semesters.map((semester) => (
                    <option key={semester._id} value={semester._id}>
                      {semester.name} {semester.academicYear}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  secondary
                  onClick={() =>
                    void loadCourseSemesterReport(reportCourseFilter, reportSemesterFilter)
                  }
                >
                  Refresh
                </Button>
              </div>
            ) : (
              <div className="table-toolbar attendance-toolbar">
                <select
                  aria-label="Select student for attendance history"
                  value={historyStudentId}
                  onChange={(event) => setHistoryStudentId(event.target.value)}
                >
                  {students.length === 0 ? (
                    <option value="">No students available</option>
                  ) : (
                    students.map((student) => (
                      <option key={student._id} value={student._id}>
                        {student.name} · {student.studentId}
                      </option>
                    ))
                  )}
                </select>
                <select
                  aria-label="Filter student history by semester"
                  value={historySemesterFilter}
                  onChange={(event) => setHistorySemesterFilter(event.target.value)}
                >
                  <option value="all">All semesters</option>
                  {semesters.map((semester) => (
                    <option key={semester._id} value={semester._id}>
                      {semester.name} {semester.academicYear}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  secondary
                  onClick={() => void loadStudentHistoryData(historyStudentId)}
                >
                  Refresh
                </Button>
              </div>
            )}
          </div>

          {reportMode === "course-semester" ? (
            <>
              {reportError && (
                <div className="attendance-alert" role="alert">
                  <span>{reportError}</span>
                  <Button
                    type="button"
                    secondary
                    onClick={() =>
                      void loadCourseSemesterReport(reportCourseFilter, reportSemesterFilter)
                    }
                  >
                    Retry
                  </Button>
                </div>
              )}

              <div className="card table-card">
                <div className="table-toolbar">
                  <div>
                    <h3>Student attendance summary</h3>
                    <p>
                      {reportCourseFilter === "all"
                        ? "All courses"
                        : `${coursesById.get(reportCourseFilter)?.courseCode ?? "Course"}`}{" "}
                      ·{" "}
                      {reportSemesterFilter === "all"
                        ? "All semesters"
                        : `${semestersById.get(reportSemesterFilter)?.name ?? ""} ${
                            semestersById.get(reportSemesterFilter)?.academicYear ?? ""
                          }`}
                    </p>
                  </div>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Present</th>
                        <th>Absent</th>
                        <th>Late</th>
                        <th>Excused</th>
                        <th>Attendance %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportLoading ? (
                        <tr>
                          <td colSpan={6} className="attendance-table-message" role="status">
                            Loading attendance report...
                          </td>
                        </tr>
                      ) : reportRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="attendance-table-message">
                            No attendance report data found for this course and semester selection.
                          </td>
                        </tr>
                      ) : (
                        reportRows.map((row, index) => {
                          const student = resolveStudent(row.student);
                          const rowKey = student?._id ?? `report-row-${index}`;
                          return (
                            <tr key={rowKey}>
                              <td>
                                <div className="person">
                                  <Avatar
                                    initials={getInitials(student?.name ?? "ST")}
                                    color="#2563eb"
                                    small
                                  />
                                  <div>
                                    <b>{student?.name ?? "Student unavailable"}</b>
                                    <small>{student?.studentId ?? "ID unavailable"}</small>
                                  </div>
                                </div>
                              </td>
                              <td>{row.present}</td>
                              <td>{row.absent}</td>
                              <td>{row.late}</td>
                              <td>{row.excused}</td>
                              <td>
                                <b>{formatRate(row.attendanceRate)}</b>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {reportCourseFilter !== "all" && (
                <div className="card table-card">
                  <div className="table-toolbar">
                    <div>
                      <h3>Course session history</h3>
                      <p>
                        {coursesById.get(reportCourseFilter)?.courseCode ?? ""} ·{" "}
                        {coursesById.get(reportCourseFilter)?.courseName ?? ""}
                      </p>
                    </div>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Semester</th>
                          <th>Session & Date</th>
                          <th>Status</th>
                          <th>Note</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reportLoading ? (
                          <tr>
                            <td colSpan={6} className="attendance-table-message" role="status">
                              Loading course attendance history...
                            </td>
                          </tr>
                        ) : filteredCourseHistory.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="attendance-table-message">
                              No attendance history records found for this course selection.
                            </td>
                          </tr>
                        ) : (
                          filteredCourseHistory.map((record) => {
                            const student = resolveStudent(record.student);
                            const session =
                              typeof record.session === "object" && record.session
                                ? record.session
                                : null;
                            const semester = resolveSemester(session?.semester);
                            return (
                              <tr key={record._id}>
                                <td>
                                  <div className="person">
                                    <Avatar
                                      initials={getInitials(student?.name ?? "ST")}
                                      color="#2563eb"
                                      small
                                    />
                                    <div>
                                      <b>{student?.name ?? "Student unavailable"}</b>
                                      <small>{student?.studentId ?? "ID unavailable"}</small>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  {semester
                                    ? `${semester.name} ${semester.academicYear}`
                                    : "Semester unavailable"}
                                </td>
                                <td>
                                  <div className="attendance-meta">
                                    <b>{session?.title ?? "Session unavailable"}</b>
                                    <small>{formatUtcDate(session?.sessionDate)}</small>
                                  </div>
                                </td>
                                <td>
                                  <Badge tone={STATUS_BADGE_TONE[record.status]}>
                                    {STATUS_LABELS[record.status]}
                                  </Badge>
                                </td>
                                <td>{record.note?.trim() || "—"}</td>
                                <td>
                                  <div className="action-icons">
                                    <button
                                      type="button"
                                      aria-label={`Edit attendance for ${student?.name ?? "student"}`}
                                      onClick={() => openEditRecordModal(record)}
                                    >
                                      <Icon name="edit" size={16} />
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
              )}
            </>
          ) : (
            <>
              {studentHistoryError && (
                <div className="attendance-alert" role="alert">
                  <span>{studentHistoryError}</span>
                  <Button
                    type="button"
                    secondary
                    onClick={() => void loadStudentHistoryData(historyStudentId)}
                  >
                    Retry
                  </Button>
                </div>
              )}

              <div className="card table-card">
                <div className="table-toolbar">
                  <div>
                    <h3>Student course attendance summary</h3>
                    <p>
                      {historyStudentId
                        ? `${studentsById.get(historyStudentId)?.name ?? "Student"} (${
                            studentsById.get(historyStudentId)?.studentId ?? ""
                          })`
                        : "Select a student"}
                    </p>
                  </div>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Course</th>
                        <th>Semester</th>
                        <th>Present</th>
                        <th>Absent</th>
                        <th>Late</th>
                        <th>Excused</th>
                        <th>Attendance %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentHistoryLoading ? (
                        <tr>
                          <td colSpan={7} className="attendance-table-message" role="status">
                            Loading student summary...
                          </td>
                        </tr>
                      ) : filteredStudentSummaries.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="attendance-table-message">
                            No attendance summary records found for this student.
                          </td>
                        </tr>
                      ) : (
                        filteredStudentSummaries.map((item, index) => {
                          const course = resolveCourse(item.course);
                          const semester = resolveSemester(item.semester);
                          return (
                            <tr key={`${getRefId(item.course)}-${getRefId(item.semester)}-${index}`}>
                              <td>
                                <div className="attendance-meta">
                                  <b>{course?.courseCode ?? "Course unavailable"}</b>
                                  <small>{course?.courseName ?? ""}</small>
                                </div>
                              </td>
                              <td>
                                {semester
                                  ? `${semester.name} ${semester.academicYear}`
                                  : "Semester unavailable"}
                              </td>
                              <td>{item.present}</td>
                              <td>{item.absent}</td>
                              <td>{item.late}</td>
                              <td>{item.excused}</td>
                              <td>
                                <b>{formatRate(item.attendanceRate)}</b>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card table-card">
                <div className="table-toolbar">
                  <div>
                    <h3>Student session history</h3>
                    <p>{filteredStudentHistory.length} attendance record(s)</p>
                  </div>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Course</th>
                        <th>Semester</th>
                        <th>Session & Date</th>
                        <th>Status</th>
                        <th>Note</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentHistoryLoading ? (
                        <tr>
                          <td colSpan={6} className="attendance-table-message" role="status">
                            Loading student attendance history...
                          </td>
                        </tr>
                      ) : filteredStudentHistory.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="attendance-table-message">
                            No session attendance records found for this student.
                          </td>
                        </tr>
                      ) : (
                        filteredStudentHistory.map((record) => {
                          const session =
                            typeof record.session === "object" && record.session
                              ? record.session
                              : null;
                          const course = resolveCourse(session?.course);
                          const semester = resolveSemester(session?.semester);
                          return (
                            <tr key={record._id}>
                              <td>
                                <div className="attendance-meta">
                                  <b>{course?.courseCode ?? "Course unavailable"}</b>
                                  <small>{course?.courseName ?? ""}</small>
                                </div>
                              </td>
                              <td>
                                {semester
                                  ? `${semester.name} ${semester.academicYear}`
                                  : "Semester unavailable"}
                              </td>
                              <td>
                                <div className="attendance-meta">
                                  <b>{session?.title ?? "Session unavailable"}</b>
                                  <small>{formatUtcDate(session?.sessionDate)}</small>
                                </div>
                              </td>
                              <td>
                                <Badge tone={STATUS_BADGE_TONE[record.status]}>
                                  {STATUS_LABELS[record.status]}
                                </Badge>
                              </td>
                              <td>{record.note?.trim() || "—"}</td>
                              <td>
                                <div className="action-icons">
                                  <button
                                    type="button"
                                    aria-label="Edit attendance record"
                                    onClick={() => openEditRecordModal(record)}
                                  >
                                    <Icon name="edit" size={16} />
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
            </>
          )}
        </div>
      )}

      {sessionModal && (
        <div className="modal-backdrop">
          <form
            className="modal attendance-modal"
            noValidate
            onSubmit={handleSaveSession}
            role="dialog"
            aria-modal="true"
            aria-labelledby="attendance-session-modal-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="attendance-session-modal-title">
                  {sessionModal.mode === "create"
                    ? "Create attendance session"
                    : "Edit attendance session"}
                </h2>
                <p>
                  {sessionModal.mode === "create"
                    ? "Create a session linked to a course, semester, and valid date."
                    : "Update the details for this attendance session."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close session form"
                onClick={closeSessionModal}
                disabled={isSubmittingSession}
              >
                <Icon name="x" />
              </button>
            </div>

            {sessionModalError && (
              <div className="attendance-alert" role="alert">
                <span>{sessionModalError}</span>
              </div>
            )}

            <label>
              Course
              <select
                name="courseId"
                required
                value={sessionModalCourseId}
                disabled={sessionModal.mode === "edit" && sessionModal.hasRecords}
                onChange={(event) => setSessionModalCourseId(event.target.value)}
              >
                <option value="" disabled>
                  Select a course
                </option>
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
                name="semesterId"
                required
                value={sessionModalSemesterId}
                disabled={sessionModal.mode === "edit" && sessionModal.hasRecords}
                onChange={(event) => {
                  const nextSemesterId = event.target.value;
                  setSessionModalSemesterId(nextSemesterId);
                  if (sessionModal.mode === "create") {
                    setSessionModalDate(defaultModalDateForSemester(nextSemesterId, sessionModalDate));
                  }
                }}
              >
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
              Session date
              <input
                name="sessionDate"
                type="date"
                required
                value={sessionModalDate}
                disabled={sessionModal.mode === "edit" && sessionModal.hasRecords}
                onChange={(event) => setSessionModalDate(event.target.value)}
              />
              {sessionModalSemesterId && semestersById.get(sessionModalSemesterId) && (
                <span className="attendance-field-hint">
                  Allowed semester range:{" "}
                  {formatUtcDate(semestersById.get(sessionModalSemesterId)?.startDate)} –{" "}
                  {formatUtcDate(semestersById.get(sessionModalSemesterId)?.endDate)}
                  {sessionModal.mode === "edit" && sessionModal.hasRecords
                    ? " (locked because attendance records exist)"
                    : ""}
                </span>
              )}
            </label>

            <label>
              Session title
              <input
                name="title"
                required
                placeholder="e.g. Lecture 1"
                value={sessionModalTitle}
                onChange={(event) => setSessionModalTitle(event.target.value)}
              />
            </label>

            <label>
              Notes (optional)
              <textarea
                name="notes"
                placeholder="Optional session notes..."
                value={sessionModalNotes}
                onChange={(event) => setSessionModalNotes(event.target.value)}
              />
            </label>

            <div className="modal-actions">
              <Button secondary type="button" onClick={closeSessionModal}>
                Cancel
              </Button>
              <button
                className="btn attendance-btn"
                type="submit"
                disabled={isSubmittingSession}
              >
                <Icon name={sessionModal.mode === "create" ? "plus" : "edit"} size={16} />{" "}
                {isSubmittingSession
                  ? sessionModal.mode === "create"
                    ? "Creating..."
                    : "Saving..."
                  : sessionModal.mode === "create"
                    ? "Create session"
                    : "Save session"}
              </button>
            </div>
          </form>
        </div>
      )}

      {editingRecord && (
        <div className="modal-backdrop">
          <form
            className="modal attendance-modal"
            noValidate
            onSubmit={handleUpdateRecord}
            role="dialog"
            aria-modal="true"
            aria-labelledby="attendance-record-modal-title"
          >
            <div className="modal-head">
              <div>
                <h2 id="attendance-record-modal-title">Edit attendance record</h2>
                <p>
                  {editingRecordStudent?.name ?? "Student"} (
                  {editingRecordStudent?.studentId ?? "ID unavailable"})
                  {editingRecordCourse ? ` · ${editingRecordCourse.courseCode}` : ""}
                  {editingRecordSession
                    ? ` · ${editingRecordSession.title} (${formatUtcDate(editingRecordSession.sessionDate)})`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit attendance record form"
                onClick={closeEditRecordModal}
                disabled={isUpdatingRecord}
              >
                <Icon name="x" />
              </button>
            </div>

            {editRecordError && (
              <div className="attendance-alert" role="alert">
                <span>{editRecordError}</span>
              </div>
            )}

            <label>
              Attendance status
              <select
                name="status"
                required
                value={editRecordStatus}
                onChange={(event) => setEditRecordStatus(event.target.value as AttendanceStatus)}
              >
                {ATTENDANCE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]} ({status})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Note
              <textarea
                name="note"
                placeholder="Add or update a note..."
                value={editRecordNote}
                onChange={(event) => setEditRecordNote(event.target.value)}
              />
            </label>

            <div className="modal-actions">
              <Button secondary type="button" onClick={closeEditRecordModal}>
                Cancel
              </Button>
              <button
                className="btn attendance-btn"
                type="submit"
                disabled={isUpdatingRecord}
              >
                <Icon name="check" size={16} />{" "}
                {isUpdatingRecord ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
