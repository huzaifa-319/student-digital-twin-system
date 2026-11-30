import { LineChart } from '../components/charts/LineChart'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { Metric } from '../components/ui/Metric'
import { PageHead } from '../components/ui/PageHead'
import { courses } from '../data/mockData'

export function DigitalTwinPage() {
  return (
    <>
      <PageHead title="Student Digital Twin" sub="A unified, real-time view of each student’s academic journey.">
        <Button icon="download" secondary>
          Generate report
        </Button>
      </PageHead>
      <div className="twin-hero card">
        <div className="twin-person">
          <Avatar initials="HA" color="#4f46e5" />
          <div>
            <span className="eyebrow">STU-2024-001</span>
            <h2>Huzaifa Ahmad</h2>
            <p>B.Sc. Computer Science · Year 3</p>
            <div>
              <Badge tone="low">Low risk</Badge>
              <Badge tone="blue">On track</Badge>
            </div>
          </div>
        </div>
        <div className="twin-select">
          <span>View student</span>
          <select>
            <option>Huzaifa Ahmad</option>
            <option>Hamad Khan</option>
            <option>Muneeb Hassan</option>
            <option>Waqas Ahmad</option>
          </select>
        </div>
      </div>
      <div className="metrics-grid">
        <Metric label="Cumulative GPA" value="3.82" change="+0.14" icon="award" tone="purple" />
        <Metric label="Attendance" value="94%" change="+1.8%" icon="check" tone="green" />
        <Metric label="Credits earned" value="84" change="of 120 credits" icon="book" tone="blue" />
        <Metric label="Progress score" value="88%" change="+4.1%" icon="trend" tone="orange" />
      </div>
      <div className="grid-2 wide-left">
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>GPA trajectory</h3>
              <p>Actual and predicted performance</p>
            </div>
            <div>
              <Badge tone="blue">● Actual</Badge> <Badge tone="medium">● Predicted</Badge>
            </div>
          </div>
          <LineChart />
        </section>
        <section className="card panel">
          <h3>Academic progress</h3>
          <div className="big-progress">
            <div>
              <strong>70%</strong>
              <span>Degree complete</span>
            </div>
          </div>
          <div className="details compact">
            <p>
              <span>Core credits</span>
              <b>62 / 72</b>
            </p>
            <p>
              <span>Elective credits</span>
              <b>22 / 48</b>
            </p>
            <p>
              <span>Expected graduation</span>
              <b>May 2026</b>
            </p>
          </div>
        </section>
      </div>
      <section className="card panel">
        <div className="panel-title">
          <div>
            <h3>Current course performance</h3>
            <p>Live performance signals from enrolled courses</p>
          </div>
          <button className="text-btn">
            View full profile <Icon name="arrow" size={14} />
          </button>
        </div>
        <div className="course-grid">
          {courses.slice(0, 4).map((c, i) => (
            <div className="course-tile" key={c[0]}>
              <div>
                <span>{c[0]}</span>
                <Badge tone={i === 3 ? 'medium' : 'low'}>{i === 0 ? 'A' : i === 1 ? 'A-' : i === 2 ? 'B+' : 'B'}</Badge>
              </div>
              <h4>{c[1]}</h4>
              <div className="mini-progress">
                <i style={{ width: `${[92, 88, 85, 79][i]}%` }} />
              </div>
              <small>
                {[92, 88, 85, 79][i]}% overall · {i === 3 ? 'Needs attention' : 'Performing well'}
              </small>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
