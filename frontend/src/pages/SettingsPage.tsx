import { Button } from '../components/ui/Button'
import { PageHead } from '../components/ui/PageHead'

export function SettingsPage() {
  return (
    <>
      <PageHead title="Settings" sub="Configure your institution, notifications, and system preferences." />
      <div className="settings-layout">
        <aside className="card settings-nav">
          <button className="active">General</button>
          <button>Academic configuration</button>
          <button>Notifications</button>
          <button>Security & access</button>
          <button>Data & integrations</button>
        </aside>
        <section className="card settings-form">
          <h2>Institution settings</h2>
          <p>Update your university’s core information and defaults.</p>
          <div className="form-grid">
            <label>
              Institution name
              <input defaultValue="Quaid-i-Azam University, Islamabad" />
            </label>
            <label>
              Institution code
              <input defaultValue="QAU-001" />
            </label>
            <label>
              Contact email
              <input defaultValue="admin@qau.edu.pk" />
            </label>
            <label>
              Academic year
              <select>
                <option>2024–2025</option>
              </select>
            </label>
            <label>
              Default grading scale
              <select>
                <option>4.0 GPA scale</option>
              </select>
            </label>
            <label>
              Time zone
              <select>
                <option>Eastern Time (UTC−05:00)</option>
              </select>
            </label>
          </div>
          <hr />
          <h3>System preferences</h3>
          <div className="toggle-row">
            <div>
              <b>Automatic risk detection</b>
              <p>Run predictive risk analysis nightly.</p>
            </div>
            <input type="checkbox" defaultChecked />
          </div>
          <div className="toggle-row">
            <div>
              <b>Email notifications</b>
              <p>Send high-risk student alerts to advisors.</p>
            </div>
            <input type="checkbox" defaultChecked />
          </div>
          <div className="form-actions">
            <Button>Save changes</Button>
          </div>
        </section>
      </div>
    </>
  )
}
