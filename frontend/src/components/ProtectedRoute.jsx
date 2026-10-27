import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Wrap a page with this to make it "members only".
// If a role is given (e.g. role="admin"), only users with that role can see it.
export default function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) return <p className="center">Loading...</p>;
  if (!user) return <Navigate to="/login" />; // not logged in: go to login
  if (role && user.role !== role) return <Navigate to="/dashboard" />; // wrong role: go to your own dashboard
  return children; // allowed: show the page
}
