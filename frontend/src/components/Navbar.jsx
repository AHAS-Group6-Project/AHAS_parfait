import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// The bar at the top of every dashboard: app name, who is logged in, and Log out.
export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <nav className="navbar">
      <strong>Hospital Appointments</strong>
      <div>
        <span>
          {user.name} ({user.role})
        </span>
        <button onClick={handleLogout}>Log out</button>
      </div>
    </nav>
  );
}
