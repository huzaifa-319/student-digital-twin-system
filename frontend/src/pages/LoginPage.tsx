import { Avatar } from "../components/ui/Avatar";
import { Badge } from "../components/ui/Badge";
import { Icon } from "../components/ui/Icon";
import { useState, type FormEvent } from "react";
import { login } from "../services/api";
import umerImg from "../umer.jpeg";

export function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState("admin@qau.edu.pk");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      onLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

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
          onSubmit={submit}
        >
          <span className="mobile-logo">SDTS</span>
          <h2>Welcome back</h2>
          <p>Sign in to your administration workspace.</p>
          <label>
            University email
            <div className="input-icon">
              <Icon name="mail" />
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
          </label>
          <label>
            <span>
              Password <a>Forgot password?</a>
            </span>
            <div className="input-icon">
              <Icon name="settings" />
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </div>
          </label>
          {error && <p role="alert" style={{ color: "#c62d34", fontSize: 10 }}>{error}</p>}
          <button className="login-button" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign in to SDTS"} <span>→</span>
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
