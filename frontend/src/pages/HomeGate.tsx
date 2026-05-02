import { Navigate } from "react-router-dom";
import { useAuth } from "../auth";
import { WelcomePage } from "./WelcomePage";

/** Logged-in users → app; guests → welcome (choose lead vs member before login). */
export function HomeGate() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="shell">
        <p className="muted">Loading…</p>
      </div>
    );
  }
  if (user) return <Navigate to="/projects" replace />;
  return <WelcomePage />;
}
