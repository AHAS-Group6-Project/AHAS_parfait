import { useAuth } from "../../context/AuthContext";
import AdminOverview from "./AdminOverview";
import DoctorOverview from "./DoctorOverview";
import PatientOverview from "./PatientOverview";

// /dashboard shows a different overview for each role.
export default function Overview() {
  const { user } = useAuth();
  if (user.role === "admin") return <AdminOverview />;
  if (user.role === "doctor") return <DoctorOverview />;
  return <PatientOverview />;
}
