import { useMemo, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHead } from '../components/ui/PageHead'
import { courses } from '../data/mockData'

export function SimulatorPage() {
  const [marks, setMarks] = useState([88, 76, 91, 82])
  const projected = useMemo(
    () =>
      (
        marks.reduce(
          (a, b) => a + (b >= 90 ? 4 : b >= 85 ? 3.7 : b >= 80 ? 3.3 : b >= 75 ? 3 : b >= 70 ? 2.7 : b >= 65 ? 2.3 : 2),
          0,
        ) / marks.length
      ).toFixed(2),
    [marks],
  )

  return (
    <>
      <PageHead title="What-If GPA Simulator" sub="Explore how hypothetical course results could impact cumulative GPA.">
        <Button secondary>Reset simulation</Button>
      </PageHead>
      <div className="sim-layout">
        <section className="card panel">
          <div className="panel-title">
            <div>
              <h3>Spring 2025 courses</h3>
              <p>Adjust expected marks to simulate outcomes</p>
            </div>
          </div>
          {courses.slice(0, 4).map((c, i) => (
            <div className="slider-row" key={c[0]}>
              <div>
                <b>
                  {c[0]} · {c[1]}
                </b>
                <small>{c[3]} credits</small>
              </div>
              <input
                type="range"
                min="40"
                max="100"
                value={marks[i]}
                onChange={(e) => setMarks(marks.map((m, j) => (j === i ? +e.target.value : m)))}
              />
              <strong>
                {marks[i]}%{' '}
                <Badge tone={marks[i] >= 85 ? 'low' : marks[i] >= 70 ? 'blue' : 'high'}>
                  {marks[i] >= 90
                    ? 'A'
                    : marks[i] >= 85
                      ? 'A-'
                      : marks[i] >= 80
                        ? 'B+'
                        : marks[i] >= 75
                          ? 'B'
                          : marks[i] >= 70
                            ? 'B-'
                            : 'C'}
                </Badge>
              </strong>
            </div>
          ))}
        </section>
        <section className="card simulation-result">
          <span className="eyebrow">PROJECTED SEMESTER GPA</span>
          <strong>{projected}</strong>
          <div className="gpa-change">
            <Icon name="trend" /> +{(+projected - 3.42).toFixed(2)} from current average
          </div>
          <div className="details">
            <p>
              <span>Current CGPA</span>
              <b>3.42</b>
            </p>
            <p>
              <span>Projected CGPA</span>
              <b>{(3.42 + (+projected - 3.42) * 0.22).toFixed(2)}</b>
            </p>
            <p>
              <span>Credits after semester</span>
              <b>99</b>
            </p>
          </div>
          <div className="sim-note">
            <Icon name="sparkle" />
            <p>
              With these marks, you are on track for the <b>Dean’s List</b> this semester.
            </p>
          </div>
        </section>
      </div>
    </>
  )
}
