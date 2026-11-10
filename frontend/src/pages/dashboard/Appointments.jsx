import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api";
import AppointmentActions from "../../components/AppointmentActions";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { formatDate, isUpcoming } from "../../utils";

// The filter tabs above the table.
const TABS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

// One page for every role: patients see "My appointments", doctors "My schedule", admins all appointments.
export default function Appointments() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState(null);
  const [tab, setTab] = useState("upcoming");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("GET", "/appointments")
      .then((data) => setAppointments(data.appointments))
      .catch((err) => setError(err.message));
  }, []);

  // Replace one appointment in the list after a status change.
  function replace(updated) {
    setAppointments(appointments.map((a) => (a._id === updated._id ? updated : a)));
  }

  if (!appointments) return error ? <div className="alert alert-error">{error}</div> : <p className="loading">Loading...</p>;

  const shown = appointments.filter((a) => {
    if (tab === "all") return true;
    if (tab === "upcoming") return isUpcoming(a);
    return a.status === tab;
  });

  const showPatient = user.role !== "patient"; // doctors and admins need to see who the patient is
  const showDoctor = user.role !== "doctor"; // patients and admins need to see the doctor

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{user.role === "doctor" ? "My schedule" : user.role === "admin" ? "All appointments" : "My appointments"}</h2>
          <p>
            {user.role === "doctor"
              ? "Confirm new requests, then mark visits as completed."
              : user.role === "admin"
              ? "Every appointment booked in the system."
              : "Track your visits or cancel one you can no longer attend."}
          </p>
        </div>
        {user.role === "patient" && (
          <Link to="/dashboard/book" className="btn">
            Book an appointment
          </Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="tabs">
          {TABS.map((t) => (
            <button key={t.key} className={tab === t.key ? "tab active" : "tab"} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <div className="empty">
            <strong>No appointments here</strong>
            Try another tab.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date and time</th>
                  {showPatient && <th>Patient</th>}
                  {showDoctor && <th>Doctor</th>}
                  <th>Reason</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => (
                  <tr key={a._id}>
                    <td>
                      <div className="person-name">{formatDate(a.date)}</div>
                      <div className="person-sub">{a.time}</div>
                    </td>
                    {showPatient && (
                      <td>
                        {a.patient.name}
                        <div className="person-sub">{a.patient.email}</div>
                      </td>
                    )}
                    {showDoctor && (
                      <td>
                        {a.doctor.name}
                        <div className="person-sub">{a.doctor.specialty}</div>
                      </td>
                    )}
                    <td>
                      {a.reason}
                      {a.notes && <div className="notes">Doctor's notes: {a.notes}</div>}
                    </td>
                    <td>
                      <StatusBadge value={a.status} />
                    </td>
                    <td>
                      <AppointmentActions appointment={a} onUpdated={replace} onError={setError} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
