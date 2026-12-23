import { useEffect, useState } from 'react'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Metric } from '../components/ui/Metric'
import { getStudentTwin, type StudentTwinData } from '../services/api'
import type { Student } from '../types'

export function StudentProfilePage({ student: s, back }: { student: Student; back: () => void }) {
  const [twin, setTwin] = useState<StudentTwinData | null>(null)
  const [loading, setLoading] = useState(Boolean(s.mongoId))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!s.mongoId) {
      setLoading(false)
      setError('This student is missing its MongoDB ID.')
      return
    }
    setLoading(true)
    getStudentTwin(s.mongoId)
      .then((response) => {
        if (!cancelled) setTwin(response.data)
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Unable to load student academic data.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [s.mongoId])

  const gpa = twin?.academic.currentCgpa
  const attendance = twin?.attendance.attendanceRate
  const semesterHistory = twin?.academic.semesterPerformance ?? []

  return (
    <>
      <button className="back-btn" onClick={back}>‹ Back to students</button>
      <div className="profile-hero card">
        <div className="profile-main">
          <Avatar initials={s.initials} color={s.color} />
          <div>
            <span className="eyebrow">{s.id}</span>
            <h1>{s.name}</h1>
            <p>{s.program} · {s.year} · {s.email}</p>
          </div>
        </div>
      </div>
      {loading && <p role="status">Loading live academic profile...</p>}
      {error && <p role="alert">{error}</p>}
      <div className="metrics-grid three">
        <Metric label="Cumulative GPA" value={gpa !== null && gpa !== undefined ? gpa.toFixed(2) : 'Not available'} icon="award" tone="purple" />
        <Metric label="Attendance rate" value={attendance !== null && attendance !== undefined ? `${attendance}%` : 'Not available'} icon="check" tone="green" />
        <Metric label="Credits completed" value={twin ? String(twin.academic.completedCourseCreditHours) : 'Not available'} icon="book" tone="blue" />
      </div>
      <div className="grid-2 wide-left">
        <section className="card panel">
          <div className="panel-title">
            <div><h3>Semester academic performance</h3><p>Calculated from published assessment results</p></div>
            {twin?.academic.gpaAvailable ? <Badge tone="low">GPA available</Badge> : <Badge tone="medium">Pending results</Badge>}
          </div>
          {semesterHistory.length ? (
            <div className="table-scroll"><table><thead><tr><th>Semester</th><th>Courses</th><th>Assessment average</th><th>GPA</th></tr></thead><tbody>
              {semesterHistory.map((item) => <tr key={item.semester._id}><td>{item.semester.name} · {item.semester.academicYear}</td><td>{item.enrollmentCount}</td><td>{item.averageAssessmentPercentage !== null ? `${item.averageAssessmentPercentage}%` : 'Pending'}</td><td>{item.gpa !== null ? item.gpa.toFixed(2) : 'Pending'}</td></tr>)}
            </tbody></table></div>
          ) : <p>{twin?.academic.gpaUnavailableReason || 'No semester performance data is available yet.'}</p>}
        </section>
        <section className="card panel">
          <h3>Academic details</h3>
          <div className="details">
            <p><span>Department</span><b>{s.program}</b></p>
            <p><span>Student ID</span><b>{s.id}</b></p>
            <p><span>Active courses</span><b>{twin?.currentCourses.length ?? 'Not available'}</b></p>
            <p><span>Published assessments</span><b>{twin?.examinations.publishedResults.length ?? 'Not available'}</b></p>
            <p><span>Risk level</span><b>{twin?.risk.level.replace(/_/g, ' ') ?? 'Not available'}</b></p>
          </div>
        </section>
      </div>
    </>
  )
}
