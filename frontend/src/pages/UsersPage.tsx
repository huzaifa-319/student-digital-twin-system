import { useEffect, useState, type FormEvent } from "react";
import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { Metric } from "../components/ui/Metric";
import { PageHead } from "../components/ui/PageHead";
import {
  createUser,
  deleteUser,
  getUsers,
  updateUser,
  type ApiUser,
  type UsersResponse,
} from "../services/api";

const emptyUser = {
  name: "",
  email: "",
  password: "",
  role: "STUDENT",
  department: "",
  studentId: "",
  status: "ACTIVE",
};

export function UsersPage() {
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [stats, setStats] = useState<UsersResponse["stats"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiUser | null>(null);
  const [form, setForm] = useState(emptyUser);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getUsers({ search, role, status, page, limit: 20 });
      setUsers(response.data);
      setStats(response.stats);
      setPages(response.pagination.pages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [search, role, status, page]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyUser);
    setModalOpen(true);
  };

  const openEdit = (user: ApiUser) => {
    setEditing(user);
    setForm({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      department: user.department,
      studentId: user.studentId,
      status: user.status,
    });
    setModalOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      if (editing) {
        const payload: Record<string, unknown> = {
          name: form.name,
          email: form.email,
          role: form.role,
          department: form.department,
          studentId: form.studentId,
          status: form.status,
        };
        if (form.password) payload.password = form.password;
        await updateUser(editing._id, payload);
        setNotice("User updated successfully.");
      } else {
        await createUser(form);
        setNotice("User created successfully.");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save user.");
    }
  };

  const deactivate = async (user: ApiUser) => {
    if (!window.confirm(`Deactivate ${user.name}?`)) return;
    try {
      await deleteUser(user._id, true);
      setNotice("User account deactivated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to deactivate user.");
    }
  };

  return (
    <>
      <PageHead title="User Management" sub="Manage platform access, permissions, and institutional roles.">
        <Button icon="plus" onClick={openCreate}>Create user</Button>
      </PageHead>
      {error && <div className="course-load-error" role="alert">{error}</div>}
      {notice && <div className="attendance-success" role="status">{notice}</div>}
      <div className="metrics-grid three">
        <Metric label="Total users" value={String(stats?.total ?? 0)} icon="users" tone="blue" />
        <Metric label="Active users" value={String(stats?.active ?? 0)} icon="check" tone="green" />
        <Metric label="Administrators" value={String(stats?.administrators ?? 0)} icon="settings" tone="purple" />
      </div>
      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field">
            <Icon name="search" />
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search users..." />
          </div>
          <select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
            <option value="">All roles</option>
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="ADMIN">Admin</option>
            <option value="FACULTY">Faculty</option>
            <option value="STUDENT">Student</option>
          </select>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>User</th><th>Role</th><th>Department</th><th>Student ID</th><th>Status</th><th>Registered</th><th /></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="course-table-message">Loading users...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={7} className="course-table-message">No users found.</td></tr>
              ) : users.map((user) => (
                <tr key={user._id}>
                  <td><div className="person"><Avatar initials={user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()} alt={user.name} color="#4f46e5" small /><div><b>{user.name}</b><small>{user.email}</small></div></div></td>
                  <td><Badge tone={user.role.includes("ADMIN") ? "purple" : user.role === "FACULTY" ? "blue" : "low"}>{user.role.replace("_", " ")}</Badge></td>
                  <td>{user.department || "—"}</td>
                  <td className="mono">{user.studentId || "—"}</td>
                  <td><Badge tone={user.status === "ACTIVE" ? "low" : "high"}>{user.status}</Badge></td>
                  <td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}</td>
                  <td><div className="action-icons"><button onClick={() => openEdit(user)} title="Edit user"><Icon name="edit" size={14} /></button>{user.status === "ACTIVE" && <button onClick={() => void deactivate(user)} title="Deactivate user"><Icon name="trash" size={14} /></button>}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pagination"><span>Page {page} of {pages}</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>←</button><button disabled={page >= pages} onClick={() => setPage(page + 1)}>→</button></div></div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <div className="modal course-modal" role="dialog" aria-modal="true">
            <div className="modal-head"><div><h2>{editing ? "Edit user" : "Create user"}</h2><p>Configure account access and role.</p></div><button onClick={() => setModalOpen(false)}><Icon name="x" /></button></div>
            <form onSubmit={save}>
              <div className="course-form-grid">
                <label>Full name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
                <label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
                <label>{editing ? "New password (optional)" : "Password"}<input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required={!editing} /></label>
                <label>Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="SUPER_ADMIN">Super Admin</option><option value="ADMIN">Admin</option><option value="FACULTY">Faculty</option><option value="STUDENT">Student</option></select></label>
                <label>Department<input value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></label>
                <label>Student ID<input value={form.studentId} onChange={(event) => setForm({ ...form, studentId: event.target.value })} /></label>
                <label>Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
              </div>
              <div className="modal-actions"><Button type="button" secondary onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit">{editing ? "Save changes" : "Create user"}</Button></div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
