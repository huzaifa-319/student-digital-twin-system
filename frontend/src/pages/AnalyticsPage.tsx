import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { PageHead } from "../components/ui/PageHead";
import { useEffect, useState } from "react";
import { getAnalyticsOverview, type AnalyticsOverview } from "../services/api";

export function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    async function loadAnalytics() {
      try {
        setLoading(true);
        setError("");

        const response = await getAnalyticsOverview();
        setAnalytics(response.data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load analytics.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadAnalytics();
  }, []);

  return (
    <>
      {loading && <p>Loading analytics...</p>}

      {error && <p className="error">{error}</p>}

      <PageHead
        title="Analytics & Risk Detection"
        sub="Predictive insights to identify students who need timely support."
      >
        <Button icon="download" secondary>
          Export insights
        </Button>
      </PageHead>
      <div className="risk-summary">
        {analytics && (
          <div className="risk-summary">
            <div className="card risk-card low">
              <div>
                <i />
                <span>Total Students</span>
              </div>
              <strong>{analytics.totalStudents}</strong>
              <p>Registered students</p>
            </div>

            <div className="card risk-card medium">
              <div>
                <i />
                <span>Active Courses</span>
              </div>
              <strong>{analytics.activeCourses}</strong>
              <p>Currently active courses</p>
            </div>

            <div className="card risk-card high">
              <div>
                <i />
                <span>Enrollments</span>
              </div>
              <strong>{analytics.totalEnrollments}</strong>
              <p>{analytics.activeEnrollments} active enrollments</p>
            </div>

            <div className="card risk-card low">
              <div>
                <i />
                <span>Average Attendance</span>
              </div>
              <strong>
                {analytics.averageAttendance !== null
                  ? `${analytics.averageAttendance}%`
                  : "N/A"}
              </strong>
              <p>Overall attendance</p>
            </div>

            <div className="card risk-card medium">
              <div>
                <i />
                <span>Average GPA</span>
              </div>
              <strong>
                {analytics.averageGpa !== null
                  ? analytics.averageGpa.toFixed(2)
                  : "N/A"}
              </strong>
              <p>{analytics.gpaUnavailableReason || "Overall GPA"}</p>
            </div>
          </div>
        )}
      </div>
      {analytics && (
        <div className="card table-card">
          <div className="table-toolbar">
            <div>
              <h3>Department Distribution</h3>
              <p>Number of students in each department</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Department</th>
                <th>Students</th>
              </tr>
            </thead>
            <tbody>
              {analytics.departmentDistribution.data.map((department) => (
                <tr key={department._id}>
                  <td>{department._id}</td>
                  <td>{department.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {analytics && (
        <div className="card table-card">
          <div className="table-toolbar">
            <div>
              <h3>Course Enrollment Distribution</h3>
              <p>Student enrollments across courses</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Course Code</th>
                <th>Course Name</th>
                <th>Department</th>
                <th>Enrollments</th>
              </tr>
            </thead>
            <tbody>
              {analytics.courseEnrollmentDistribution.data.map((course) => (
                <tr key={course.courseId}>
                  <td>{course.courseCode}</td>
                  <td>{course.courseName}</td>
                  <td>{course.department}</td>
                  <td>{course.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {analytics && (
        <div className="card table-card">
          <div className="table-toolbar">
            <div>
              <h3>Semester Enrollment Distribution</h3>
              <p>Student enrollments across semesters</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Semester</th>
                <th>Academic Year</th>
                <th>Enrollments</th>
              </tr>
            </thead>
            <tbody>
              {analytics.semesterEnrollmentDistribution.data.map((semester) => (
                <tr key={semester.semesterId}>
                  <td>{semester.name}</td>
                  <td>{semester.academicYear}</td>
                  <td>{semester.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
