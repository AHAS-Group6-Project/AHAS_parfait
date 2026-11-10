import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Wrap a page with this to make it "members only".
// If roles are given (e.g. roles={["admin"]}), only those roles can see it.
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) return <p className="loading">Loading...</p>;
  if (!user) return <Navigate to="/login" />; // not logged in: go to login
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" />; // wrong role: back to the overview
  return children; // allowed: show the page
}
