import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api";
import StatusBadge from "../../components/StatusBadge";
import { formatDate, initials } from "../../utils";

const STATUSES = ["pending", "confirmed", "completed", "cancelled"];

export default function AdminOverview() {
  const [users, setUsers] = useState(null);
  const [appointments, setAppointments] = useState(null);
  const [error, setError] = useState("");

  // Load users and appointments at the same time.
  useEffect(() => {
    Promise.all([apiRequest("GET", "/users"), apiRequest("GET", "/appointments")])
      .then(([userData, appointmentData]) => {
        setUsers(userData.users);
        setAppointments(appointmentData.appointments);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!users || !appointments) return <p className="loading">Loading...</p>;

  const count = (role) => users.filter((u) => u.role === role).length;
  const waitingDoctors = users.filter((u) => u.role === "doctor" && u.approved === false).length;
  const byStatus = (status) => appointments.filter((a) => a.status === status).length;

  // The 5 most recently booked appointments.
  const recent = [...appointments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Hospital overview</h2>
          <p>Activity across all patients, doctors and appointments.</p>
        </div>
        <Link to="/dashboard/users" className="btn">
          Manage users
        </Link>
      </div>

      {waitingDoctors > 0 && (
        <div className="alert alert-warning">
          {waitingDoctors === 1 ? "1 doctor is" : `${waitingDoctors} doctors are`} waiting for your approval before
          patients can book them. <Link to="/dashboard/users?filter=pending">Review now</Link>
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Patients</div>
          <div className="stat-value">{count("patient")}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Doctors</div>
          <div className="stat-value">{count("doctor")}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Appointments</div>
          <div className="stat-value">{appointments.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Awaiting confirmation</div>
          <div className="stat-value">{byStatus("pending")}</div>
        </div>
      </div>

      <div className="grid-main">
        <div className="card">
          <div className="card-header">
            <h3>Recent bookings</h3>
            <Link to="/dashboard/appointments" className="small">
              View all
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="muted">No appointments yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((a) => (
                    <tr key={a._id}>
                      <td>{a.patient.name}</td>
                      <td>
                        {a.doctor.name}
                        <div className="person-sub">{a.doctor.specialty}</div>
                      </td>
                      <td>
                        {formatDate(a.date)}, {a.time}
                      </td>
                      <td>
                        <StatusBadge value={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <div className="card">
            <div className="card-header">
              <h3>Appointments by status</h3>
            </div>
            {STATUSES.map((status) => (
              <div className="bar-row" key={status}>
                <div className="bar-label">
                  <span style={{ textTransform: "capitalize" }}>{status}</span>
                  <strong>{byStatus(status)}</strong>
                </div>
                <div className="bar">
                  {/* The bar's width is the share of appointments with this status */}
                  <div
                    className="bar-fill"
                    style={{ width: appointments.length ? (byStatus(status) / appointments.length) * 100 + "%" : 0 }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-header">
              <h3>Newest users</h3>
            </div>
            <ul className="list">
              {users.slice(0, 5).map((u) => (
                <li className="list-item" key={u._id}>
                  <div className="person">
                    <div className="avatar">{initials(u.name)}</div>
                    <div>
                      <div className="person-name">{u.name}</div>
                      <div className="person-sub">{u.email}</div>
                    </div>
                  </div>
                  <StatusBadge value={u.role} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
