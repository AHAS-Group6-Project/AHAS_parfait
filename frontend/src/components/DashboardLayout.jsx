import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";
import { formatDate, initials, today } from "../utils";
import Icon from "./Icon";
import Logo from "./Logo";

// The links in the sidebar, for each role.
const MENU = {
  patient: [
    { to: "/dashboard", label: "Overview", icon: "home" },
    { to: "/dashboard/book", label: "Book with chatbot", icon: "chat" },
    { to: "/dashboard/appointments", label: "My appointments", icon: "calendar" },
    { to: "/dashboard/doctors", label: "Find a doctor", icon: "doctor" },
    { to: "/dashboard/security", label: "Security", icon: "shield" },
  ],
  doctor: [
    { to: "/dashboard", label: "Overview", icon: "home" },
    { to: "/dashboard/appointments", label: "My schedule", icon: "calendar" },
    { to: "/dashboard/security", label: "Security", icon: "shield" },
  ],
  admin: [
    { to: "/dashboard", label: "Overview", icon: "home" },
    { to: "/dashboard/appointments", label: "Appointments", icon: "calendar" },
    { to: "/dashboard/users", label: "Users", icon: "users" },
    { to: "/dashboard/doctors", label: "Doctors", icon: "doctor" },
    { to: "/dashboard/security", label: "Security", icon: "shield" },
  ],
};

// Messages shown above every dashboard page while something about the account is not finished:
// the email is not confirmed yet, or a new doctor is waiting for an admin's approval.
function AccountNotices({ user }) {
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function resend() {
    setError("");
    setSending(true);
    try {
      const data = await apiRequest("POST", "/auth/resend-verification");
      setSent(data.message);
    } catch (err) {
      setError(err.message);
    }
    setSending(false);
  }

  return (
    <>
      {user.role === "doctor" && !user.approved && (
        <div className="alert alert-warning">
          <Icon name="clock" size={16} />
          <span>
            Your doctor account is waiting for approval by an administrator. Patients will be able to find and book
            you once it is approved. We'll let you know by email.
          </span>
        </div>
      )}

      {!user.emailVerified && (
        <div className="alert alert-warning">
          <Icon name="alert" size={16} />
          <span>
            {sent ||
              `Please confirm your email address: we sent a link to ${user.email}.` +
                (user.role === "patient" ? " You need to confirm it before booking." : "")}{" "}
            {error && <strong>{error} </strong>}
            {!sent && (
              <button type="button" className="link-button" onClick={resend} disabled={sending}>
                {sending ? "Sending..." : "Send a new link"}
              </button>
            )}
          </span>
        </div>
      )}
    </>
  );
}

// The frame around every dashboard page: sidebar on the left, top bar, and the page itself.
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const menu = MENU[user.role];
  const current = menu.find((item) => item.to === location.pathname);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <Logo to="/dashboard" />
        <p className="sidebar-label">Menu</p>
        <nav className="sidebar-nav">
          {menu.map((item) => (
            // "end" makes /dashboard active only on the overview, not on every sub-page
            <NavLink key={item.to} to={item.to} end>
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="avatar">{initials(user.name)}</div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{user.name}</div>
            <div className="sidebar-user-role">{user.specialty || user.role}</div>
          </div>
          <button className="icon-button" onClick={handleLogout} title="Log out" aria-label="Log out">
            <Icon name="logout" size={16} />
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <h1>{current ? current.label : "Dashboard"}</h1>
          <span className="topbar-date">{formatDate(today())}</span>
        </header>
        <main className="app-content">
          <AccountNotices user={user} />
          {/* The page that matches the URL (Overview, Appointments...) appears here */}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
