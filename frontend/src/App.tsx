import { useEffect, useState } from "react";
import { Header } from "./components/layout/Header";
import { Sidebar } from "./components/layout/Sidebar";
import { initialStudents } from "./data/mockData";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { AttendancePage } from "./pages/AttendancePage";
import { CoursesPage } from "./pages/CoursesPage";
import { DigitalTwinPage } from "./pages/DigitalTwinPage";
import { ExaminationsPage } from "./pages/ExaminationsPage";
import { LoginPage } from "./pages/LoginPage";
import { OverviewPage } from "./pages/OverviewPage";
import { RecommendationsPage } from "./pages/RecommendationsPage";
import { SemestersPage } from "./pages/SemestersPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SimulatorPage } from "./pages/SimulatorPage";
import { StudentsPage } from "./pages/StudentsPage";
import { UsersPage } from "./pages/UsersPage";
import { getStudentTwin, getStudents } from "./services/api";
import type { PageName, Student } from "./types";

export default function App() {
  const [loggedIn, setLoggedIn] = useState(() =>
    typeof localStorage !== "undefined" && Boolean(localStorage.getItem("sdts_token")),
  );
  const [page, setPage] = useState<PageName>("Overview");
  const [students, setStudents] = useState<Student[]>(initialStudents);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [sidebar, setSidebar] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadStudents = async () => {
      try {
        const response = await getStudents();
        if (!response.success) {
          throw new Error(
            "The students API returned an unsuccessful response.",
          );
        }

        if (!cancelled) {
          const enrichedStudents = await Promise.all(
            response.data.map(async (student) => {
              let gpa = Number.NaN;
              let attendance = Number.NaN;
              let risk: Student["risk"] = "N/A" as Student["risk"];
              try {
                const twinResponse = await getStudentTwin(student._id);
                const twin = twinResponse.data;
                if (twin.academic.gpaAvailable && twin.academic.currentCgpa !== null) {
                  gpa = twin.academic.currentCgpa;
                }
                if (twin.attendance.attendanceRate !== null) {
                  attendance = twin.attendance.attendanceRate;
                }
                if (twin.risk.level === "LOW") risk = "Low";
                else if (twin.risk.level === "MEDIUM") risk = "Medium";
                else if (twin.risk.level === "HIGH") risk = "High";
              } catch {
                // Keep the profile visible when one student's twin is unavailable.
              }
              return {
                id: student.studentId,
                mongoId: student._id,
                name: student.name,
                email: student.email,
                program: student.department,
                year: `Semester ${student.semester}`,
                gpa,
                attendance,
                risk,
                initials:
                  student.name
                    .split(/\s+/)
                    .map((part) => part[0] ?? "")
                    .join("")
                    .slice(0, 2)
                    .toUpperCase() || "ST",
                color: "#4f46e5",
              };
            }),
          );
          if (!cancelled) setStudents(enrichedStudents);
        }
      } catch (error) {
        if (!cancelled) {
          setStudentsError(
            error instanceof Error
              ? error.message
              : "An unexpected error occurred.",
          );
        }
      } finally {
        if (!cancelled) {
          setStudentsLoading(false);
        }
      }
    };

    void loadStudents();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!loggedIn) return <LoginPage onLogin={() => setLoggedIn(true)} />;

  const renderContent = () => {
    switch (page) {
      case "Overview":
        return <OverviewPage go={setPage} />;
      case "Students":
        if (studentsLoading) {
          return <p role="status">Loading students...</p>;
        }
        if (studentsError) {
          return <p role="alert">Unable to load students: {studentsError}</p>;
        }
        return <StudentsPage students={students} setStudents={setStudents} />;
      case "Courses":
        return <CoursesPage />;
      case "Semesters":
        return <SemestersPage />;
      case "Enrollments":
        return <SemestersPage enrollment />;
      case "Attendance":
        return <AttendancePage />;
      case "Examinations":
        return <ExaminationsPage />;
      case "Digital Twin":
        return <DigitalTwinPage />;
      case "Analytics":
        return <AnalyticsPage />;
      case "Recommendations":
        return <RecommendationsPage />;
      case "Simulator":
        return <SimulatorPage />;
      case "User Management":
        return <UsersPage />;
      case "Settings":
        return <SettingsPage />;
    }
  };

  return (
    <div className="app">
      <Sidebar
        page={page}
        open={sidebar}
        onSelectPage={setPage}
        onClose={() => setSidebar(false)}
      />
      <div className="main">
        <Header
          page={page}
          profileOpen={profileOpen}
          onToggleSidebar={() => setSidebar(!sidebar)}
          onToggleProfile={() => setProfileOpen(!profileOpen)}
          onLogout={() => {
            localStorage.removeItem("sdts_token");
            localStorage.removeItem("sdts_user");
            setLoggedIn(false);
            setProfileOpen(false);
            setSidebar(false);
            setPage("Overview");
          }}
        />
        <main>
          {page === "Digital Twin" && (
            <div className="subnav">
              <button className="active">Academic profile</button>
              <button onClick={() => setPage("Analytics")}>
                Risk analysis
              </button>
              <button onClick={() => setPage("Recommendations")}>
                Recommendations
              </button>
              <button onClick={() => setPage("Simulator")}>
                What-If simulator
              </button>
            </div>
          )}
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
