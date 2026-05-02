import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth";

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="layout">
      <header className="topbar">
        <NavLink to="/projects" className="brand">
          Team Tasks
        </NavLink>
        <div className="topbar-right">
          <span className="muted user-pill">
            {user?.name}
            {user?.accountRole && (
              <span className="account-role-tag">{user.accountRole === "ADMIN" ? "Admin account" : "Member account"}</span>
            )}
          </span>
          <NavLink to="/projects/profile" className="btn ghost">
            Profile
          </NavLink>
          <button type="button" className="btn ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
