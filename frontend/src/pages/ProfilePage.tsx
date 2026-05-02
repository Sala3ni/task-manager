import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PasswordInput } from "../components/PasswordInput";
import { useAuth } from "../auth";

export function ProfilePage() {
  const { user, token, updateProfile, changePassword } = useAuth();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [pwPending, setPwPending] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  async function onSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setPending(true);
    try {
      await updateProfile(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setPending(false);
    }
  }

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setPwError(null);
    if (newPw !== confirmPw) {
      setPwError("New passwords do not match");
      return;
    }
    setPwPending(true);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setPwPending(false);
    }
  }

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to="/projects">Projects</Link>
        <span className="muted">/</span>
        <span>Profile</span>
      </div>

      <header className="page-head">
        <h1>Profile</h1>
      </header>

      <section className="card" style={{ maxWidth: 420 }}>
        <form onSubmit={onSaveName} className="form">
          {error && <div className="alert error">{error}</div>}
          <label>
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={1}
              maxLength={120}
              autoComplete="name"
            />
          </label>
          <label>
            Email
            <input type="email" value={user?.email ?? ""} disabled className="input-disabled" />
          </label>
          <label>
            Role
            <input
              type="text"
              value={user?.accountRole === "ADMIN" ? "Admin" : "Member"}
              disabled
              className="input-disabled"
            />
          </label>
          <button type="submit" className="btn primary" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </form>
      </section>

      <section className="card" style={{ maxWidth: 420, marginTop: "1rem" }}>
        <h2 className="profile-section-title">Password</h2>
        <form onSubmit={onChangePassword} className="form">
          {pwError && <div className="alert error">{pwError}</div>}
          <PasswordInput
            label="Current password"
            value={currentPw}
            onChange={setCurrentPw}
            autoComplete="current-password"
            required
          />
          <PasswordInput
            label="New password"
            value={newPw}
            onChange={setNewPw}
            autoComplete="new-password"
            required
            minLength={8}
          />
          <PasswordInput
            label="Confirm new password"
            value={confirmPw}
            onChange={setConfirmPw}
            autoComplete="new-password"
            required
            minLength={8}
          />
          <button type="submit" className="btn primary" disabled={pwPending}>
            {pwPending ? "Updating…" : "Update password"}
          </button>
        </form>
      </section>
    </div>
  );
}
