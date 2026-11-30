import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHead } from '../components/ui/PageHead'
import { courses, initialStudents } from '../data/mockData'

const semestersList = [
  ['Spring 2025', 'Jan 13 — May 16, 2025', 'In progress', 'blue'],
  ['Fall 2024', 'Aug 26 — Dec 20, 2024', 'Completed', 'low'],
  ['Summer 2024', 'May 27 — Aug 2, 2024', 'Completed', 'low'],
  ['Spring 2024', 'Jan 15 — May 17, 2024', 'Completed', 'low'],
] as const

export function SemestersPage({ enrollment = false }: { enrollment?: boolean }) {
  return (
    <>
      <PageHead
        title={enrollment ? 'Course Enrollment' : 'Semester Management'}
        sub={
          enrollment
            ? 'Review and manage student course registrations.'
            : 'Configure academic terms, dates, and enrollment periods.'
        }
      >
        <Button icon="plus">{enrollment ? 'New enrollment' : 'Create semester'}</Button>
      </PageHead>
      {!enrollment && (
        <div className="semester-banner">
          <div>
            <Badge tone="blue">CURRENT SEMESTER</Badge>
            <h2>Spring 2025</h2>
            <p>January 13 — May 16, 2025</p>
          </div>
          <div className="semester-count">
            <span>Instruction week</span>
            <b>
              9 <small>of 16</small>
            </b>
            <div>
              <i style={{ width: '56%' }} />
            </div>
          </div>
          <Button secondary>Manage semester</Button>
        </div>
      )}
      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field">
            <Icon name="search" size={17} />
            <input placeholder={enrollment ? 'Search student or course...' : 'Search semesters...'} />
          </div>
          <Button icon="filter" secondary>
            Filters
          </Button>
        </div>
        {enrollment ? (
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Course</th>
                <th>Enrolled on</th>
                <th>Type</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {initialStudents.slice(0, 5).map((s, i) => (
                <tr key={s.id}>
                  <td>
                    <div className="person">
                      <Avatar initials={s.initials} color={s.color} small />
                      <div>
                        <b>{s.name}</b>
                        <small>{s.id}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <b>{courses[i][0]}</b> · {courses[i][1]}
                  </td>
                  <td>Jan {8 + i}, 2025</td>
                  <td>Core course</td>
                  <td>
                    <Badge tone="low">Enrolled</Badge>
                  </td>
                  <td>
                    <Icon name="more" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="semester-list">
            {semestersList.map((x, i) => (
              <div className="semester-row" key={x[0]}>
                <span className="semester-icon">
                  <Icon name="calendar" />
                </span>
                <div>
                  <h3>
                    {x[0]} {i === 0 && <small>Current</small>}
                  </h3>
                  <p>{x[1]}</p>
                </div>
                <span>284 courses</span>
                <span>12,486 students</span>
                <Badge tone={x[3]}>{x[2]}</Badge>
                <Icon name="more" />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
