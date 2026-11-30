import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { Metric } from '../components/ui/Metric'
import { PageHead } from '../components/ui/PageHead'
import { systemUsers } from '../data/mockData'

export function UsersPage() {
  return (
    <>
      <PageHead title="User Management" sub="Manage platform access, permissions, and institutional roles.">
        <Button icon="plus">Invite user</Button>
      </PageHead>
      <div className="metrics-grid three">
        <Metric label="Administrators" value="18" change="+2 this month" icon="settings" tone="purple" />
        <Metric label="Teachers" value="642" change="+14 this month" icon="users" tone="blue" />
        <Metric label="Student accounts" value="12,486" change="98% active" icon="students" tone="green" />
      </div>
      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field">
            <Icon name="search" />
            <input placeholder="Search users..." />
          </div>
          <select>
            <option>All roles</option>
            <option>Admin</option>
            <option>Teacher</option>
            <option>Student</option>
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Department</th>
              <th>Last active</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {systemUsers.map((u) => (
              <tr key={u.email}>
                <td>
                  <div className="person">
                    <Avatar initials={u.initials} src={u.avatarSrc} alt={u.name} color={u.color} small />
                    <div>
                      <b>{u.name}</b>
                      <small>{u.email}</small>
                    </div>
                  </div>
                </td>
                <td>
                  <Badge tone={u.role === 'System Administrator' ? 'purple' : u.role === 'Teacher' ? 'blue' : 'low'}>
                    {u.role}
                  </Badge>
                </td>
                <td>{u.department}</td>
                <td>{u.lastActive}</td>
                <td>
                  <Badge tone="low">Active</Badge>
                </td>
                <td>
                  <Icon name="more" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
