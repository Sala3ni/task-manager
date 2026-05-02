import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { PasswordInput } from "../components/PasswordInput";
import { useAuth, type AccountRole } from "../auth";

export function RegisterPage() {
  const { user, register, loading } = useAuth();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountRole, setAccountRole] = useState<AccountRole>("MEMBER");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const prefilled = (location.state as { email?: string } | null)?.email;
    if (prefilled) setEmail(prefilled);
  }, [location.state]);

  if (!loading && user) return <Navigate to="/projects" replace />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await register(name, email, password, accountRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <h1>Register</h1>
        <form onSubmit={onSubmit} className="form">
          {error && <div className="alert error">{error}</div>}
          <label>
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
              minLength={1}
            />
          </label>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <PasswordInput
            label="Password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            required
            minLength={8}
          />
          <fieldset className="role-fieldset" aria-label="Role">
            <label className="role-option">
              <input
                type="radio"
                name="accountRole"
                checked={accountRole === "ADMIN"}
                onChange={() => setAccountRole("ADMIN")}
              />
              <span>Admin</span>
            </label>
            <label className="role-option">
              <input
                type="radio"
                name="accountRole"
                checked={accountRole === "MEMBER"}
                onChange={() => setAccountRole("MEMBER")}
              />
              <span>Member</span>
            </label>
          </fieldset>
          <button type="submit" className="btn primary" disabled={pending}>
            {pending ? "Creating…" : "Sign up"}
          </button>
        </form>
        <p className="auth-switch">
          <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}
