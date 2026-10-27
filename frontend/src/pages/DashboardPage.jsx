import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// /dashboard sends each user to the dashboard of their role:
// admin -> /admin, doctor -> /doctor, patient -> /patient
export default function DashboardPage() {
  const { user } = useAuth();
  return <Navigate to={"/" + user.role} />;
}
