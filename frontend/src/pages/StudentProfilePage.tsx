import { LineChart } from '../components/charts/LineChart'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Metric } from '../components/ui/Metric'
import type { Student } from '../types'

export function StudentProfilePage({ student: s, back }: { student: Student; back: () => void }) {
  return (
    <>
      <button className="back-btn" onClick={back}>
        ‹ Back to students
      </button>
      <div className="profile-hero card">
        <div className="profile-main">
          <Avatar initials={s.initials} color={s.color} />
          <div>
            <span className="eyebrow">{s.id}</span>
            <h1>{s.name}</h1>
            <p>
              {s.program} · {s.year} · {s.email}
            </p>
          </div>
        </div>
        <Button icon="edit" secondary>
          Edit profile
        </Button>
      </div>
      <div className="metrics-grid three">
        <Metric label="Cumulative GPA" value={s.gpa.toFixed(2)} change="+0.14" icon="award" tone="purple" />
        <Metric label="Attendance rate" value={`${s.attendance}%`} change="+1.8%" icon="check" tone="green" />
        <Metric label="Credits completed" value="84 / 120" change="70% complete" icon="book" tone="blue" />
      </div>
      <div className="grid-2 wide-left">
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>GPA history</h3>
              <p>Semester-wise academic performance</p>
            </div>
            <Badge tone="low">On track</Badge>
          </div>
          <LineChart />
        </section>
        <section className="card panel">
          <h3>Academic details</h3>
          <div className="details">
            <p>
              <span>Academic advisor</span>
              <b>Dr. Sarah Mitchell</b>
            </p>
            <p>
              <span>Current semester</span>
              <b>Spring 2025</b>
            </p>
            <p>
              <span>Enrollment status</span>
              <Badge tone="low">Active</Badge>
            </p>
            <p>
              <span>Expected graduation</span>
              <b>May 2026</b>
            </p>
          </div>
        </section>
      </div>
    </>
  )
}
