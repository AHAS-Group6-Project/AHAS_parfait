import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import Logo from "../components/Logo";
import { useAuth } from "../context/auth-context";

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <Logo to="/dashboard" />
        <nav onClick={() => setMenuOpen(false)}>
          <NavLink to="/dashboard" end>Overview</NavLink>
          <NavLink to="/dashboard/profile">Profile &amp; security</NavLink>
        </nav>
        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">{initials}</span>
          <div>
            <strong>{user.name}</strong>
            <span className="muted role-tag">{user.role}{user.specialty ? ` · ${user.specialty}` : ""}</span>
          </div>
        </div>
        <button className="btn btn-ghost btn-block" onClick={handleLogout}>Log out</button>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="btn btn-ghost btn-sm menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
            ☰
          </button>
          <span className="muted">
            {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
          </span>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
