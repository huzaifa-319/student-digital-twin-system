import { useState, type SubmitEvent } from 'react'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHead } from '../components/ui/PageHead'
import type { Student } from '../types'
import { StudentProfilePage } from './StudentProfilePage'

export function StudentsPage({
  students,
  setStudents,
}: {
  students: Student[]
  setStudents: (students: Student[]) => void
}) {
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(false)
  const [selected, setSelected] = useState<Student | null>(null)

  const filtered = students.filter((s) =>
    `${s.name} ${s.id} ${s.program}`.toLowerCase().includes(query.toLowerCase()),
  )

  const addStudent = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const name = String(fd.get('name') ?? '').trim()
    const email = String(fd.get('email') ?? '').trim()
    if (!name || !email) return
    const initials =
      name
        .split(/\s+/)
        .map((x) => x[0]?.toUpperCase() ?? '')
        .join('')
        .slice(0, 2) || 'ST'
    setStudents([
      ...students,
      {
        id: `STU-2025-${String(students.length + 1).padStart(3, '0')}`,
        name,
        email,
        program: String(fd.get('program') ?? 'Computer Science'),
        year: 'Year 1',
        gpa: 0,
        attendance: 100,
        risk: 'Low',
        initials,
        color: '#2563eb',
      },
    ])
    e.currentTarget.reset()
    setModal(false)
  }

  if (selected) return <StudentProfilePage student={selected} back={() => setSelected(null)} />

  return (
    <>
      <PageHead title="Students" sub="Manage student records, academic profiles, and progress.">
        <Button icon="download" secondary>
          Export CSV
        </Button>
        <Button icon="plus" onClick={() => setModal(true)}>
          Add student
        </Button>
      </PageHead>
      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field">
            <Icon name="search" size={17} />
            <input
              placeholder="Search by name, ID, or program..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Button icon="filter" secondary>
            Filters
          </Button>
          <select>
            <option>All programs</option>
            <option>Computer Science</option>
            <option>Data Science</option>
          </select>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Student ID</th>
                <th>Program</th>
                <th>Year</th>
                <th>GPA</th>
                <th>Attendance</th>
                <th>Risk status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} onClick={() => setSelected(s)}>
                  <td>
                    <div className="person">
                      <Avatar initials={s.initials} color={s.color} small />
                      <div>
                        <b>{s.name}</b>
                        <small>{s.email}</small>
                      </div>
                    </div>
                  </td>
                  <td className="mono">{s.id}</td>
                  <td>{s.program}</td>
                  <td>{s.year}</td>
                  <td>
                    <b>{s.gpa.toFixed(2)}</b>
                  </td>
                  <td>
                    <span className={s.attendance < 80 ? 'negative' : ''}>{s.attendance}%</span>
                  </td>
                  <td>
                    <Badge tone={s.risk.toLowerCase()}>{s.risk}</Badge>
                  </td>
                  <td>
                    <button className="icon-btn">
                      <Icon name="more" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pagination">
          <span>Showing {filtered.length} of 12,486 students</span>
          <div>
            <button disabled>Previous</button>
            <button className="active">1</button>
            <button>2</button>
            <button>3</button>
            <button>Next</button>
          </div>
        </div>
      </div>
      {modal && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={addStudent}>
            <div className="modal-head">
              <div>
                <h2>Add new student</h2>
                <p>Create a student record for the current intake.</p>
              </div>
              <button type="button" onClick={() => setModal(false)}>
                <Icon name="x" />
              </button>
            </div>
            <label>
              Full name
              <input name="name" required placeholder="e.g. Ayesha Siddiqui" />
            </label>
            <label>
              University email
              <input name="email" type="email" required placeholder="ayesha@qau.edu.pk" />
            </label>
            <label>
              Academic program
              <select name="program">
                <option>Computer Science</option>
                <option>Data Science</option>
                <option>Cybersecurity</option>
                <option>Software Engineering</option>
              </select>
            </label>
            <div className="modal-actions">
              <Button secondary type="button" onClick={() => setModal(false)}>
                Cancel
              </Button>
              <Button icon="plus">Create student</Button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
