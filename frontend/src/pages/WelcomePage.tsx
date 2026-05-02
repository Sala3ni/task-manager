import { Link } from "react-router-dom";

export function WelcomePage() {
  return (
    <div className="welcome-landing">
      <div className="welcome-landing-mesh" aria-hidden />
      <div className="welcome-landing-inner">
        <div className="welcome-landing-card card">
          <p className="welcome-landing-eyebrow">Team collaboration</p>
          <h1 className="welcome-landing-title">Team Task Manager</h1>
          <p className="welcome-landing-lead">
            Plan projects, assign tasks, and see status in one place — with admin and member
            roles that match how your team really works.
          </p>
          <ul className="welcome-landing-features">
            <li>Projects and members in one workspace</li>
            <li>Tasks with assignees, due dates, and priorities</li>
            <li>Per-project dashboard for progress at a glance</li>
          </ul>
          <div className="welcome-landing-actions">
            <Link className="btn primary" to="/login">
              Login
            </Link>
            <Link className="btn ghost" to="/register">
              Register
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
