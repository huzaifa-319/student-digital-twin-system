import { useCallback, useEffect, useMemo, useState } from "react";
import { Donut, type DonutSegment } from "../components/charts/Donut";
import { LineChart } from "../components/charts/LineChart";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { Metric } from "../components/ui/Metric";
import { PageHead } from "../components/ui/PageHead";
import {
  getAnalyticsOverview,
  getAnalyticsPerformance,
  getCurrentUser,
  getRecentActivity,
  getRiskDistribution,
  getSettings,
  type AnalyticsOverview,
  type ApiSettings,
  type ApiUser,
  type DashboardActivity,
  type RiskDistribution,
  type SemesterPerformancePoint,
} from "../services/api";
import type { IconName, PageName } from "../types";

type DashboardErrors = {
  overview?: string;
  performance?: string;
  risk?: string;
  activity?: string;
  settings?: string;
  user?: string;
};

const activityIcons: Record<DashboardActivity["type"], IconName> = {
  examination: "check",
  enrollment: "students",
  attendance: "calendar",
  course: "book",
  recommendation: "alert",
  user: "users",
};

const activityTones: Record<DashboardActivity["type"], string> = {
  examination: "green",
  enrollment: "blue",
  attendance: "purple",
  course: "purple",
  recommendation: "orange",
  user: "blue",
};

const riskSegments = (risk: RiskDistribution): DonutSegment[] => [
  { label: "Low risk", value: risk.low, color: "#2563eb", className: "low" },
  { label: "Medium risk", value: risk.medium, color: "#f59e0b", className: "medium" },
  { label: "High risk", value: risk.high, color: "#ef4444", className: "high" },
  {
    label: "Insufficient data",
    value: risk.insufficientData,
    color: "#aab3c0",
    className: "insufficient",
  },
];

function timezoneOrLocal(timezone?: string): string | undefined {
  if (!timezone) return undefined;
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return timezone;
  } catch {
    return undefined;
  }
}

function greetingFor(user: ApiUser | null, timezone?: string): string {
  if (!user) return "Overview";
  const safeTimezone = timezoneOrLocal(timezone);
  let hour = new Date().getHours();
  try {
    const formattedHour = new Intl.DateTimeFormat("en", {
      hour: "numeric",
      hour12: false,
      ...(safeTimezone ? { timeZone: safeTimezone } : {}),
    }).format(new Date());
    hour = Number(formattedHour) % 24;
  } catch {
    // Use the browser's local hour if the runtime cannot format this timezone.
  }
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${greeting}, ${user.name}`;
}

function formatActivityTime(value: string, timezone?: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      ...(timezoneOrLocal(timezone) ? { timeZone: timezoneOrLocal(timezone) } : {}),
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function csvCell(value: string | number): string {
  const text = String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function OverviewPage({ go }: { go: (page: PageName) => void }) {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [performance, setPerformance] = useState<SemesterPerformancePoint[]>([]);
  const [risk, setRisk] = useState<RiskDistribution | null>(null);
  const [activity, setActivity] = useState<DashboardActivity[]>([]);
  const [settings, setSettings] = useState<ApiSettings | null>(null);
  const [user, setUser] = useState<ApiUser | null>(null);
  const [errors, setErrors] = useState<DashboardErrors>({});
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState("5");
  const [exportError, setExportError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrors({});
    const [
      overviewResult,
      performanceResult,
      riskResult,
      activityResult,
      settingsResult,
      userResult,
    ] = await Promise.allSettled([
      getAnalyticsOverview({ limit: 100 }),
      getAnalyticsPerformance(100),
      getRiskDistribution(),
      getRecentActivity(),
      getSettings(),
      getCurrentUser(),
    ]);

    const nextErrors: DashboardErrors = {};
    if (overviewResult.status === "fulfilled") {
      setOverview(overviewResult.value.data);
    } else {
      nextErrors.overview =
        overviewResult.reason instanceof Error
          ? overviewResult.reason.message
          : "Unable to load dashboard statistics.";
    }
    if (performanceResult.status === "fulfilled") {
      setPerformance(performanceResult.value.semesterTrend);
    } else {
      nextErrors.performance =
        performanceResult.reason instanceof Error
          ? performanceResult.reason.message
          : "Unable to load academic performance.";
    }
    if (riskResult.status === "fulfilled") {
      setRisk(riskResult.value.data);
    } else {
      nextErrors.risk =
        riskResult.reason instanceof Error
          ? riskResult.reason.message
          : "Unable to load risk distribution.";
    }
    if (activityResult.status === "fulfilled") {
      setActivity(activityResult.value.data);
    } else {
      nextErrors.activity =
        activityResult.reason instanceof Error
          ? activityResult.reason.message
          : "Unable to load recent activity.";
    }
    if (settingsResult.status === "fulfilled") {
      setSettings(settingsResult.value.data);
    } else {
      nextErrors.settings =
        settingsResult.reason instanceof Error
          ? settingsResult.reason.message
          : "Unable to load institution settings.";
    }
    if (userResult.status === "fulfilled") {
      setUser(userResult.value.data);
    } else {
      nextErrors.user =
        userResult.reason instanceof Error
          ? userResult.reason.message
          : "Unable to load the authenticated user.";
    }
    setErrors(nextErrors);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const visiblePerformance = useMemo(() => {
    if (range === "all") return performance;
    return performance.slice(-Number(range));
  }, [performance, range]);

  const chartData = useMemo(
    () =>
      visiblePerformance.map((point) => ({
        label: `${point.semester.name} ${point.semester.academicYear}`,
        value: point.averageAssessmentPercentage,
      })),
    [visiblePerformance],
  );

  const departmentRows = overview?.departmentEnrollmentDistribution?.data ?? [];
  const departmentMax = Math.max(0, ...departmentRows.map((row) => row.count));
  const departmentTotal = departmentRows.reduce((total, row) => total + row.count, 0);

  const exportReport = () => {
    setExportError("");
    if (!overview) {
      setExportError("Dashboard statistics are unavailable; no report was created.");
      return;
    }
    try {
      const rows: (string | number)[][] = [
        ["SDTS Overview Dashboard Report"],
        ["Generated at", new Date().toISOString()],
        ["Institution", settings?.universityName || "Unavailable"],
        ["Total students", overview.totalStudents],
        [
          "Average GPA",
          overview.averageGpa === null
            ? `N/A - ${overview.gpaUnavailableReason || "Not available"}`
            : overview.averageGpa.toFixed(2),
        ],
        [
          "Average attendance",
          overview.averageAttendance === null
            ? "N/A - No attendance records available"
            : `${overview.averageAttendance.toFixed(2)}%`,
        ],
        ["High-risk students", risk?.high ?? "Unavailable"],
        [],
        ["Enrollment by department", "Active enrollments", "Share of displayed departments"],
        ...(departmentRows.length
          ? departmentRows.map((department) => [
              department._id,
              department.count,
              departmentTotal
                ? `${((department.count / departmentTotal) * 100).toFixed(2)}%`
                : "0.00%",
            ])
          : [["No active enrollment records", 0, "0.00%"]]),
        [],
        ["Semester", "Average assessment percentage"],
        ...(errors.performance
          ? [["Unavailable", errors.performance]]
          : visiblePerformance.length
            ? visiblePerformance.map((point) => [
                `${point.semester.name} ${point.semester.academicYear}`,
                `${point.averageAssessmentPercentage.toFixed(2)}%`,
              ])
            : [["No published assessment results", "N/A"]]),
      ];
      const content = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
      const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "sdts-overview-report.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Unable to export the report.");
    }
  };

  const safeTimezone = timezoneOrLocal(settings?.timezone);
  const greeting = greetingFor(user, safeTimezone);
  const institutionName = settings?.universityName || "Institution name unavailable";
  const riskLegendSegments = risk ? riskSegments(risk) : [];

  return (
    <>
      <PageHead title={greeting} sub={`Here’s what’s happening across ${institutionName} today.`}>
        <Button icon="download" secondary onClick={exportReport}>
          Export report
        </Button>
        <Button icon="plus" onClick={() => go("Students")}>
          Add student
        </Button>
      </PageHead>
      {Object.keys(errors).length > 0 && (
        <div className="course-load-error" role="alert">
          <span>Some dashboard data could not be loaded. {Object.values(errors).join(" ")}</span>
          <button className="text-btn" onClick={() => void loadDashboard()}>
            Retry
          </button>
        </div>
      )}
      {exportError && (
        <p className="course-load-error" role="alert">
          {exportError}
        </p>
      )}
      {loading && <p role="status">Refreshing dashboard data...</p>}
      <div className="metrics-grid">
        <Metric
          label="Total students"
          value={
            overview ? overview.totalStudents.toLocaleString() : loading ? "Loading..." : "N/A"
          }
          caption="Registered student records"
          icon="students"
          tone="blue"
        />
        <Metric
          label="Average GPA"
          value={
            overview?.averageGpa === null
              ? "N/A"
              : overview?.averageGpa !== undefined
                ? overview.averageGpa.toFixed(2)
                : loading
                  ? "Loading..."
                  : "N/A"
          }
          caption={overview?.gpaUnavailableReason || "Credit-hour-weighted GPA"}
          icon="award"
          tone="purple"
        />
        <Metric
          label="Avg. attendance"
          value={
            overview?.averageAttendance === null
              ? "N/A"
              : overview?.averageAttendance !== undefined
                ? `${overview.averageAttendance.toFixed(2)}%`
                : loading
                  ? "Loading..."
                  : "N/A"
          }
          caption={
            overview?.averageAttendance === null
              ? "No attendance records available"
              : "Excused sessions excluded from denominator"
          }
          icon="check"
          tone="green"
        />
        <Metric
          label="At-risk students"
          value={risk ? risk.high.toLocaleString() : loading ? "Loading..." : "N/A"}
          caption={
            risk
              ? `${risk.insufficientData.toLocaleString()} have insufficient data`
              : "High-risk classification"
          }
          icon="alert"
          tone="orange"
        />
      </div>
      <div className="grid-2 wide-left">
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Academic performance</h3>
              <p>Average published assessment percentage by semester</p>
            </div>
            <select
              aria-label="Semester range"
              value={range}
              onChange={(event) => setRange(event.target.value)}
            >
              <option value="5">Last 5 semesters</option>
              <option value="10">Last 10 semesters</option>
              <option value="all">All semesters</option>
            </select>
          </div>
          {errors.performance ? (
            <p className="course-table-message" role="alert">
              {errors.performance}
            </p>
          ) : chartData.length ? (
            <LineChart data={chartData} />
          ) : (
            <p className="course-table-message">
              {loading
                ? "Loading semester performance..."
                : "No published assessment results are available for the selected range."}
            </p>
          )}
        </section>
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Risk distribution</h3>
              <p>Student Digital Twin risk classifications</p>
            </div>
            <button
              type="button"
              aria-label="Refresh risk distribution"
              onClick={() => void loadDashboard()}
            >
              <Icon name="more" />
            </button>
          </div>
          {errors.risk ? (
            <p className="course-table-message" role="alert">
              {errors.risk}
            </p>
          ) : risk?.dataAvailable ? (
            <>
              <div className="risk-donut">
                <Donut segments={riskLegendSegments} total={risk.totalStudents} />
                <div className="legend">
                  {riskLegendSegments.map((segment) => (
                    <p key={segment.label}>
                      <i className={segment.className} />
                      {segment.label}
                      <b>
                        {segment.value.toLocaleString()} (
                        {risk.totalStudents
                          ? ((segment.value / risk.totalStudents) * 100).toFixed(1)
                          : "0.0"}
                        %)
                      </b>
                    </p>
                  ))}
                </div>
              </div>
              <small>
                Chart total includes students with insufficient data; they are not classified as low
                risk. {risk.attendancePolicy}
              </small>
            </>
          ) : (
            <p className="course-table-message">
              {loading
                ? "Loading risk distribution..."
                : risk
                  ? risk.totalStudents === 0
                    ? "No student records are available for risk calculation."
                    : `${risk.insufficientData.toLocaleString()} students have insufficient records to calculate risk.`
                  : "Risk information is unavailable."}
            </p>
          )}
        </section>
      </div>
      <div className="grid-2">
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Enrollment by Department</h3>
              <p>Active enrollments grouped by course department</p>
            </div>
            <button className="text-btn" onClick={() => go("Analytics")}>
              View analytics <Icon name="arrow" size={14} />
            </button>
          </div>
          {errors.overview ? (
            <p className="course-table-message" role="alert">
              {errors.overview}
            </p>
          ) : departmentRows.length ? (
            departmentRows.map((row) => (
              <div className="progress-row" key={row._id}>
                <span>{row._id || "Department unavailable"}</span>
                <div>
                  <i
                    style={{ width: `${departmentMax ? (row.count / departmentMax) * 100 : 0}%` }}
                  />
                </div>
                <b>
                  {row.count.toLocaleString()} ·{" "}
                  {departmentTotal ? ((row.count / departmentTotal) * 100).toFixed(1) : "0.0"}%
                </b>
              </div>
            ))
          ) : (
            <p className="course-table-message">
              {loading
                ? "Loading enrollment distribution..."
                : "No active enrollment records are available."}
            </p>
          )}
        </section>
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Recent activity</h3>
              <p>Latest recorded system updates</p>
            </div>
          </div>
          {errors.activity ? (
            <p className="course-table-message" role="alert">
              {errors.activity}
            </p>
          ) : activity.length ? (
            activity.map((item, index) => (
              <div className="activity" key={`${item.type}-${item.timestamp}-${index}`}>
                <span className={`activity-icon ${activityTones[item.type]}`}>
                  <Icon name={activityIcons[item.type]} size={16} />
                </span>
                <div>
                  <b>{item.title}</b>
                  <small>{item.detail || "Details unavailable"}</small>
                </div>
                <time dateTime={item.timestamp}>
                  {formatActivityTime(item.timestamp, safeTimezone)}
                </time>
              </div>
            ))
          ) : (
            <p className="course-table-message">
              {loading ? "Loading recent activity..." : "No recent activity."}
            </p>
          )}
        </section>
      </div>
    </>
  );
}
