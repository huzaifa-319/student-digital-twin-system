import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHead } from '../components/ui/PageHead'
import type { IconName } from '../types'

const recommendationItems: readonly [IconName, string, string, string, string][] = [
  [
    'alert',
    'Priority action',
    'Schedule academic advisor meeting',
    'Hamad’s GPA has declined by 0.38 over two semesters. A structured academic plan can address course load and study strategies.',
    'high',
  ],
  [
    'check',
    'Attendance',
    'Improve attendance in DS220',
    'Attendance in Applied Data Analytics is 64%. Attending the next five sessions would raise course attendance to 76%.',
    'medium',
  ],
  [
    'book',
    'Study support',
    'Join the Statistics peer study group',
    'Performance indicates difficulty with regression analysis. The Tuesday peer group aligns with Hamad’s open schedule.',
    'blue',
  ],
  [
    'clock',
    'Time management',
    'Create a weekly coursework schedule',
    'Three assignments were submitted late this month. A suggested study schedule has been prepared based on current deadlines.',
    'purple',
  ],
]

export function RecommendationsPage() {
  return (
    <>
      <PageHead title="Recommendations" sub="Personalized, data-informed actions to improve student outcomes.">
        <Button icon="sparkle">Generate recommendations</Button>
      </PageHead>
      <div className="recommend-layout">
        <div className="student-mini card">
          <div className="person">
            <Avatar initials="HK" color="#ea580c" />
            <div>
              <b>Hamad Khan</b>
              <small>Data Science · Year 2</small>
            </div>
          </div>
          <div className="details compact">
            <p>
              <span>Risk status</span>
              <Badge tone="high">High risk</Badge>
            </p>
            <p>
              <span>Current GPA</span>
              <b>2.41</b>
            </p>
            <p>
              <span>Attendance</span>
              <b className="negative">72%</b>
            </p>
          </div>
          <select>
            <option>Switch student</option>
          </select>
        </div>
        <div className="recommendations">
          {recommendationItems.map((r, i) => (
            <div className="card recommendation" key={i}>
              <span className={`rec-icon ${r[4]}`}>
                <Icon name={r[0]} />
              </span>
              <div>
                <Badge tone={r[4]}>{r[1]}</Badge>
                <h3>{r[2]}</h3>
                <p>{r[3]}</p>
                <div>
                  <button className="text-btn">
                    View action plan <Icon name="arrow" size={14} />
                  </button>
                  <small>Confidence: {94 - i * 3}%</small>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
