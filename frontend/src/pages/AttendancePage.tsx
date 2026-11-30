import { useState } from 'react'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { PageHead } from '../components/ui/PageHead'
import { initialStudents } from '../data/mockData'

export function AttendancePage() {
  const [present, setPresent] = useState<Record<string, boolean>>(
    Object.fromEntries(initialStudents.map((s, i) => [s.id, i !== 1])),
  )

  return (
    <>
      <PageHead title="Attendance" sub="Record and monitor daily student attendance.">
        <Button icon="download" secondary>
          Attendance report
        </Button>
        <Button icon="check">Save attendance</Button>
      </PageHead>
      <div className="class-selector card">
        <div>
          <label>
            Course
            <select>
              <option>CS301 · Advanced Algorithms</option>
              <option>CS315 · Database Systems</option>
            </select>
          </label>
          <label>
            Date
            <input type="date" defaultValue="2025-03-12" />
          </label>
          <label>
            Session
            <select>
              <option>Lecture · 10:00 AM</option>
            </select>
          </label>
        </div>
        <div>
          <span>Class attendance</span>
          <strong>
            {Math.round((Object.values(present).filter(Boolean).length / initialStudents.length) * 100)}%
          </strong>
        </div>
      </div>
      <div className="card table-card">
        <div className="table-toolbar">
          <div>
            <h3>Attendance register</h3>
            <p>48 enrolled students · Wednesday, March 12</p>
          </div>
          <Button
            secondary
            onClick={() => setPresent(Object.fromEntries(initialStudents.map((s) => [s.id, true])))}
          >
            Mark all present
          </Button>
        </div>
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Previous attendance</th>
              <th>Status</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {initialStudents.map((s) => (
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
                  <b>{s.attendance}%</b>
                </td>
                <td>
                  <div className="segment">
                    <button
                      className={present[s.id] ? 'on present' : ''}
                      onClick={() => setPresent({ ...present, [s.id]: true })}
                    >
                      Present
                    </button>
                    <button
                      className={!present[s.id] ? 'on absent' : ''}
                      onClick={() => setPresent({ ...present, [s.id]: false })}
                    >
                      Absent
                    </button>
                  </div>
                </td>
                <td>
                  <input className="note-input" placeholder="Add a note..." />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
