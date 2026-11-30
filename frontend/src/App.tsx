import { useState } from "react";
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
import type { PageName, Student } from "./types";

export default function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [page, setPage] = useState<PageName>("Overview");
  const [students, setStudents] = useState<Student[]>(initialStudents);
  const [sidebar, setSidebar] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  if (!loggedIn) return <LoginPage onLogin={() => setLoggedIn(true)} />;

  const renderContent = () => {
    switch (page) {
      case "Overview":
        return <OverviewPage go={setPage} />;
      case "Students":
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
