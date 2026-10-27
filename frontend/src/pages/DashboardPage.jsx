import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Only logged-in users see this page (see ProtectedRoute in App.jsx).
// Appointments and the chatbot will be added here later.
export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="card">
      <h1>Welcome, {user.name}</h1>
      <p>Email: {user.email}</p>
      <p>Role: {user.role}</p>
      <button onClick={handleLogout}>Log out</button>
    </div>
  );
}
