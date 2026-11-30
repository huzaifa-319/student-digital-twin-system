import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHead } from '../components/ui/PageHead'
import { courses } from '../data/mockData'

export function CoursesPage() {
  return (
    <>
      <PageHead title="Course Management" sub="Create, organize, and manage the university course catalog.">
        <Button icon="download" secondary>
          Import courses
        </Button>
        <Button icon="plus">Add course</Button>
      </PageHead>
      <div className="stats-strip card">
        <div>
          <small>Active courses</small>
          <b>284</b>
        </div>
        <div>
          <small>Departments</small>
          <b>18</b>
        </div>
        <div>
          <small>Total enrollments</small>
          <b>8,492</b>
        </div>
        <div>
          <small>Avg. class size</small>
          <b>42</b>
        </div>
      </div>
      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field">
            <Icon name="search" size={17} />
            <input placeholder="Search courses..." />
          </div>
          <select>
            <option>All departments</option>
          </select>
          <select>
            <option>Spring 2025</option>
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th>Course</th>
              <th>Department</th>
              <th>Credits</th>
              <th>Instructor</th>
              <th>Students</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c[0]}>
                <td>
                  <div className="course-name">
                    <span>
                      <Icon name="book" />
                    </span>
                    <div>
                      <b>{c[1]}</b>
                      <small>{c[0]}</small>
                    </div>
                  </div>
                </td>
                <td>{c[2]}</td>
                <td>{c[3]} credits</td>
                <td>{c[4]}</td>
                <td>{c[5]} / 60</td>
                <td>
                  <Badge tone="low">Active</Badge>
                </td>
                <td>
                  <div className="action-icons">
                    <button>
                      <Icon name="edit" size={16} />
                    </button>
                    <button>
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
