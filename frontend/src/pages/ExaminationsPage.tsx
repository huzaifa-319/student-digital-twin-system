import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { Metric } from '../components/ui/Metric'
import { PageHead } from '../components/ui/PageHead'

const examRows = [
  ['Midterm Examination', 'CS301', 'Mar 04, 2025', '78.4 / 100', '94%', 'Published'],
  ['Database Design Project', 'CS315', 'Mar 01, 2025', '82.6 / 100', '96%', 'Published'],
  ['Statistics Quiz 2', 'DS220', 'Feb 27, 2025', '74.2 / 100', '88%', 'Published'],
  ['Network Security Lab', 'CY240', 'Mar 10, 2025', '—', '—', 'Grading'],
  ['Architecture Case Study', 'SE310', 'Mar 14, 2025', '—', '—', 'Scheduled'],
] as const

export function ExaminationsPage() {
  return (
    <>
      <PageHead title="Examinations & Results" sub="Manage assessments, marks, grades, and result publishing.">
        <Button icon="download" secondary>
          Export results
        </Button>
        <Button icon="plus">Create examination</Button>
      </PageHead>
      <div className="metrics-grid three">
        <Metric label="Scheduled exams" value="42" change="Next 30 days" icon="calendar" tone="blue" />
        <Metric label="Results pending" value="8" change="Requires action" icon="clock" tone="orange" />
        <Metric label="Pass rate" value="91.4%" change="+3.2%" icon="award" tone="green" />
      </div>
      <div className="card table-card">
        <div className="table-toolbar">
          <div>
            <h3>Recent examination results</h3>
            <p>Spring 2025 assessment records</p>
          </div>
          <select>
            <option>All courses</option>
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th>Assessment</th>
              <th>Course</th>
              <th>Date</th>
              <th>Average mark</th>
              <th>Pass rate</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {examRows.map((x, i) => (
              <tr key={i}>
                <td>
                  <b>{x[0]}</b>
                </td>
                <td>
                  <Badge tone="blue">{x[1]}</Badge>
                </td>
                <td>{x[2]}</td>
                <td>
                  <b>{x[3]}</b>
                </td>
                <td>{x[4]}</td>
                <td>
                  <Badge tone={x[5] === 'Published' ? 'low' : x[5] === 'Grading' ? 'medium' : 'blue'}>{x[5]}</Badge>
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
