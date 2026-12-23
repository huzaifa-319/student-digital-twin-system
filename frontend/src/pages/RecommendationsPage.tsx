import { useEffect, useState } from "react";
import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { Metric } from "../components/ui/Metric";
import { PageHead } from "../components/ui/PageHead";
import {
  generateRecommendationsForStudent,
  getRecommendations,
  getStudents,
  updateRecommendationStatus,
  type ApiRecommendation,
  type Student,
} from "../services/api";

export function RecommendationsPage() {
  const [items, setItems] = useState<ApiRecommendation[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<ApiRecommendation | null>(null);
  const [stats, setStats] = useState({ total: 0, high: 0, medium: 0, low: 0, completed: 0, pending: 0 });

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getRecommendations({
        studentId,
        category,
        priority,
        status,
        search,
      });
      setItems(response.data);
      setStats(response.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load recommendations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void getStudents().then((response) => setStudents(response.data)).catch(() => undefined);
  }, []);

  useEffect(() => { void load(); }, [studentId, category, priority, status, search]);

  const generate = async () => {
    if (!studentId) {
      setError("Select a student before generating recommendations.");
      return;
    }
    setError("");
    try {
      await generateRecommendationsForStudent(studentId);
      setNotice("Recommendations generated from recorded academic data.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate recommendations.");
    }
  };

  const changeStatus = async (item: ApiRecommendation, nextStatus: ApiRecommendation["status"]) => {
    try {
      await updateRecommendationStatus(item._id, nextStatus);
      setNotice("Recommendation status updated.");
      await load();
      if (selected?._id === item._id) setSelected({ ...item, status: nextStatus });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update recommendation.");
    }
  };

  const selectedStudent = typeof selected?.student === "object" ? selected.student : null;

  return (
    <>
      <PageHead title="Recommendations" sub="Personalized, data-informed actions to improve student outcomes.">
        <Button icon="sparkle" onClick={() => void generate()}>Generate recommendations</Button>
      </PageHead>
      {error && <div className="course-load-error" role="alert">{error}</div>}
      {notice && <div className="attendance-success" role="status">{notice}</div>}
      <div className="metrics-grid">
        <Metric label="Total" value={String(stats.total)} icon="sparkle" tone="blue" />
        <Metric label="High priority" value={String(stats.high)} icon="alert" tone="orange" />
        <Metric label="Medium priority" value={String(stats.medium)} icon="clock" tone="purple" />
        <Metric label="Completed" value={String(stats.completed)} icon="check" tone="green" />
      </div>
      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field"><Icon name="search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search recommendations..." /></div>
          <select value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">All students</option>{students.map((student) => <option key={student._id} value={student._id}>{student.name} · {student.studentId}</option>)}</select>
          <select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option><option>Academic Performance</option><option>Attendance</option><option>Course Improvement</option><option>Academic Progress</option><option>Study Planning</option></select>
          <select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="">All priorities</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></select>
          <select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="PENDING">Pending</option><option value="IN_PROGRESS">In Progress</option><option value="COMPLETED">Completed</option><option value="DISMISSED">Dismissed</option></select>
        </div>
        <div className="recommendations" style={{ padding: 12 }}>
          {loading ? <p role="status" style={{ padding: 20 }}>Loading recommendations...</p> : items.length === 0 ? <p style={{ padding: 20 }}>No recommendations found. Generate recommendations for a selected student.</p> : items.map((item) => {
            const student = typeof item.student === "object" && item.student ? item.student : null;
            return (
              <div className="card recommendation" key={item._id}>
                <span className={`rec-icon ${item.priority.toLowerCase()}`}><Icon name={item.priority === "HIGH" ? "alert" : "sparkle"} /></span>
                <div>
                  <Badge tone={item.priority.toLowerCase()}>{item.category}</Badge>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <div><small>{student?.name || "Student"} · {student?.studentId || "ID unavailable"}</small><Badge tone={item.priority.toLowerCase()}>{item.priority}</Badge></div>
                  <div><button className="text-btn" onClick={() => setSelected(item)}>View details <Icon name="arrow" size={14} /></button><small>{item.status.replace("_", " ")}</small></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <div className="modal course-modal" role="dialog" aria-modal="true">
            <div className="modal-head"><div><h2>{selected.title}</h2><p>{selected.category}</p></div><button onClick={() => setSelected(null)}><Icon name="x" /></button></div>
            <div className="details compact">
              {selectedStudent && <p><span>Student</span><b>{selectedStudent.name}</b></p>}
              {selectedStudent && <p><span>Student ID</span><b>{selectedStudent.studentId}</b></p>}
              <p><span>Priority</span><Badge tone={selected.priority.toLowerCase()}>{selected.priority}</Badge></p>
              <p><span>Status</span><Badge tone={selected.status === "COMPLETED" ? "low" : selected.status === "DISMISSED" ? "high" : "medium"}>{selected.status.replace("_", " ")}</Badge></p>
              <p><span>Created</span><b>{new Date(selected.createdAt).toLocaleString()}</b></p>
            </div>
            <hr />
            <h3 style={{ fontSize: 12 }}>Reason</h3><p style={{ fontSize: 10, lineHeight: 1.6 }}>{selected.reason}</p>
            <h3 style={{ fontSize: 12 }}>Suggested action</h3><p style={{ fontSize: 10, lineHeight: 1.6 }}>{selected.suggestedAction}</p>
            {Object.keys(selected.evidence || {}).length > 0 && <><h3 style={{ fontSize: 12 }}>Supporting data</h3><pre style={{ fontSize: 9, whiteSpace: "pre-wrap", background: "#f6f8fb", padding: 12, borderRadius: 8 }}>{JSON.stringify(selected.evidence, null, 2)}</pre></>}
            <div className="modal-actions">
              {selected.status !== "COMPLETED" && <Button secondary onClick={() => void changeStatus(selected, "COMPLETED")}>Mark completed</Button>}
              {selected.status !== "DISMISSED" && <Button secondary onClick={() => void changeStatus(selected, "DISMISSED")}>Dismiss</Button>}
              {selected.status !== "IN_PROGRESS" && <Button onClick={() => void changeStatus(selected, "IN_PROGRESS")}>Start</Button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
