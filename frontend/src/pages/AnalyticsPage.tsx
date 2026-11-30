import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHead } from '../components/ui/PageHead'
import { initialStudents } from '../data/mockData'

const riskSummary = [
  ['Low risk', '8,991', '72%', 'low'],
  ['Medium risk', '3,211', '26%', 'medium'],
  ['High risk', '284', '2%', 'high'],
] as const

export function AnalyticsPage() {
  const risks = initialStudents.filter((s) => s.risk !== 'Low')

  return (
    <>
      <PageHead title="Analytics & Risk Detection" sub="Predictive insights to identify students who need timely support.">
        <Button icon="download" secondary>
          Export insights
        </Button>
      </PageHead>
      <div className="risk-summary">
        {riskSummary.map((x) => (
          <div className={`card risk-card ${x[3]}`} key={x[0]}>
            <div>
              <i />
              <span>{x[0]}</span>
            </div>
            <strong>{x[1]}</strong>
            <p>{x[2]} of student population</p>
          </div>
        ))}
      </div>
      <div className="card table-card">
        <div className="table-toolbar">
          <div>
            <h3>Students requiring attention</h3>
            <p>Prioritized by predictive risk score</p>
          </div>
          <select>
            <option>All risk levels</option>
            <option>High risk</option>
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Risk level</th>
              <th>Key risk factors</th>
              <th>GPA</th>
              <th>Attendance</th>
              <th>Trend</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {risks.map((s, i) => (
              <tr key={s.id}>
                <td>
                  <div className="person">
                    <Avatar initials={s.initials} color={s.color} small />
                    <div>
                      <b>{s.name}</b>
                      <small>{s.program}</small>
                    </div>
                  </div>
                </td>
                <td>
                  <Badge tone={s.risk.toLowerCase()}>{s.risk} risk</Badge>
                </td>
                <td>
                  <div className="factor-list">
                    {s.attendance < 80 && <Badge tone="high">Low attendance</Badge>}
                    <Badge tone="medium">{s.gpa < 2.6 ? 'GPA decline' : 'Missing work'}</Badge>
                  </div>
                </td>
                <td>
                  <b>{s.gpa}</b>
                </td>
                <td>{s.attendance}%</td>
                <td>
                  <span className="negative">↘ {3 + i}%</span>
                </td>
                <td>
                  <button className="text-btn">View analysis</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="insight card">
        <span>
          <Icon name="sparkle" size={22} />
        </span>
        <div>
          <h3>AI insight</h3>
          <p>
            Students with attendance below 75% are <b>3.4× more likely</b> to experience a GPA decline. Early outreach
            within 7 days improves recovery outcomes by 28%.
          </p>
        </div>
        <Button secondary>View recommendations</Button>
      </div>
    </>
  )
}
