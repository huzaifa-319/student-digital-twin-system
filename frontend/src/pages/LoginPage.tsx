import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Icon } from "../components/ui/Icon";
import umerImg from "../umer.jpeg";

export function LoginPage({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="login-page">
      <div className="login-brand">
        <div className="logo large">
          <span>
            <Icon name="twin" size={26} />
          </span>
          <div>
            <b>SDTS</b>
            <small>Student Digital Twin System</small>
          </div>
        </div>
        <div className="login-message">
          <Badge tone="blue">QUAID-I-AZAM UNIVERSITY, ISLAMABAD</Badge>
          <h1>
            Every student.
            <br />
            <em>Understood.</em>
          </h1>
          <p>
            Turn academic data into timely insight, personalized support, and
            better outcomes for every learner.
          </p>
          <div className="login-quote">
            <p>
              “SDTS helps our advisors see the complete student journey and act
              before small challenges become barriers.”
            </p>
            <div>
              <Avatar initials="UR" src={umerImg} alt="Dr. Umer Rashid" small />
              <span>
                <b>Dr. Umer Rashid</b>
                <small>Assitant Professor</small>
              </span>
            </div>
          </div>
        </div>
        <div className="orb orb-one" />
        <div className="orb orb-two" />
      </div>
      <div className="login-form-wrap">
        <form
          className="login-card"
          onSubmit={(e) => {
            e.preventDefault();
            onLogin();
          }}
        >
          <span className="mobile-logo">SDTS</span>
          <h2>Welcome back</h2>
          <p>Sign in to your administration workspace.</p>
          <label>
            University email
            <div className="input-icon">
              <Icon name="mail" />
              <input type="email" defaultValue="admin@qau.edu.pk" required />
            </div>
          </label>
          <label>
            <span>
              Password <a>Forgot password?</a>
            </span>
            <div className="input-icon">
              <Icon name="settings" />
              <input type="password" defaultValue="password123" required />
            </div>
          </label>
          <button className="login-button">
            Sign in to SDTS <span>→</span>
          </button>
          <div className="secure-note">
            Protected by university single sign-on
          </div>
        </form>
        <p className="login-footer">
          © 2025 Quaid-i-Azam University, Islamabad · Privacy · Support
        </p>
      </div>
    </div>
  );
}
