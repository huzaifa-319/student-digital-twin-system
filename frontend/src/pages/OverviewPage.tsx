import { Donut } from '../components/charts/Donut'
import { LineChart } from '../components/charts/LineChart'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { Metric } from '../components/ui/Metric'
import { PageHead } from '../components/ui/PageHead'
import type { IconName, PageName } from '../types'

const facultyEnrollments = [
  ['Engineering & Technology', 78, '3,824'],
  ['Business & Economics', 63, '2,971'],
  ['Arts & Humanities', 48, '2,104'],
  ['Natural Sciences', 39, '1,856'],
  ['Health Sciences', 31, '1,731'],
] as const

const recentActivity: readonly [IconName, string, string, string, string][] = [
  ['check', 'Examination results published', 'CS301 · Advanced Algorithms', '12 min ago', 'green'],
  ['students', '34 new students enrolled', 'Spring 2025 intake', '1 hr ago', 'blue'],
  ['alert', 'Risk status changed', 'Hamad Khan moved to High Risk', '2 hrs ago', 'orange'],
  ['book', 'Course schedule updated', 'Data Analytics · Room B204', '4 hrs ago', 'purple'],
]

export function OverviewPage({ go }: { go: (page: PageName) => void }) {
  return (
    <>
      <PageHead
        title="Good morning, Dr. Umer Rashid"
        sub="Here’s what’s happening across Quaid-i-Azam University, Islamabad today."
      >
        <Button icon="download" secondary>
          Export report
        </Button>
        <Button icon="plus" onClick={() => go('Students')}>
          Add student
        </Button>
      </PageHead>
      <div className="metrics-grid">
        <Metric label="Total students" value="12,486" change="+8.2%" icon="students" tone="blue" />
        <Metric label="Average GPA" value="3.42" change="+0.18" icon="award" tone="purple" />
        <Metric label="Avg. attendance" value="87.6%" change="+2.4%" icon="check" tone="green" />
        <Metric label="At-risk students" value="284" change="-12.5%" icon="alert" tone="orange" />
      </div>
      <div className="grid-2 wide-left">
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Academic performance</h3>
              <p>Average GPA across all departments</p>
            </div>
            <select>
              <option>Last 5 semesters</option>
            </select>
          </div>
          <LineChart />
        </section>
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Risk distribution</h3>
              <p>Current student risk levels</p>
            </div>
            <button>
              <Icon name="more" />
            </button>
          </div>
          <div className="risk-donut">
            <Donut value={72} label="Low risk" />
            <div className="legend">
              <p>
                <i className="low" />
                Low risk <b>8,991</b>
              </p>
              <p>
                <i className="medium" />
                Medium risk <b>3,211</b>
              </p>
              <p>
                <i className="high" />
                High risk <b>284</b>
              </p>
            </div>
          </div>
        </section>
      </div>
      <div className="grid-2">
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Enrollment by faculty</h3>
              <p>Active students this semester</p>
            </div>
            <button className="text-btn">
              View analytics <Icon name="arrow" size={14} />
            </button>
          </div>
          {facultyEnrollments.map((x) => (
            <div className="progress-row" key={x[0]}>
              <span>{x[0]}</span>
              <div>
                <i style={{ width: `${x[1]}%` }} />
              </div>
              <b>{x[2]}</b>
            </div>
          ))}
        </section>
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Recent activity</h3>
              <p>Latest system updates</p>
            </div>
            <button className="text-btn">View all</button>
          </div>
          {recentActivity.map((x, i) => (
            <div className="activity" key={i}>
              <span className={`activity-icon ${x[4]}`}>
                <Icon name={x[0]} size={16} />
              </span>
              <div>
                <b>{x[1]}</b>
                <small>{x[2]}</small>
              </div>
              <time>{x[3]}</time>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
