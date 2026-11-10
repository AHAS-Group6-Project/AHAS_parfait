import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api";
import AppointmentActions from "../../components/AppointmentActions";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { formatDate, greeting, initials, isUpcoming, today } from "../../utils";

export default function DoctorOverview() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState(null);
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

  const todays = appointments.filter((a) => a.date === today() && a.status !== "cancelled");
  const requests = appointments.filter((a) => a.status === "pending" && a.date >= today());
  const upcoming = appointments.filter((a) => a.status === "confirmed" && isUpcoming(a));
  const completed = appointments.filter((a) => a.status === "completed").length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>
            {greeting()}, {user.name}
          </h2>
          <p>{user.specialty} &middot; here is your day.</p>
        </div>
        <Link to="/dashboard/appointments" className="btn btn-outline">
          Open my schedule
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Today</div>
          <div className="stat-value">{todays.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Requests to review</div>
          <div className="stat-value">{requests.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Confirmed upcoming</div>
          <div className="stat-value">{upcoming.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Completed visits</div>
          <div className="stat-value">{completed}</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3>Today's schedule</h3>
            <span className="muted small">{formatDate(today())}</span>
          </div>
          {todays.length === 0 ? (
            <div className="empty">
              <strong>No appointments today</strong>
              Your confirmed visits for today will appear here.
            </div>
          ) : (
            <ul className="list">
              {todays.map((a) => (
                <li className="list-item" key={a._id}>
                  <div className="person">
                    <div className="avatar">{initials(a.patient.name)}</div>
                    <div>
                      <div className="person-name">
                        {a.time} &middot; {a.patient.name}
                      </div>
                      <div className="person-sub">{a.reason}</div>
                    </div>
                  </div>
                  <StatusBadge value={a.status} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Requests awaiting confirmation</h3>
          </div>
          {requests.length === 0 ? (
            <div className="empty">
              <strong>All caught up</strong>
              New booking requests will appear here.
            </div>
          ) : (
            <ul className="list">
              {requests.map((a) => (
                <li className="list-item" key={a._id}>
                  <div>
                    <div className="person-name">{a.patient.name}</div>
                    <div className="person-sub">
                      {formatDate(a.date)}, {a.time} &middot; {a.reason}
                    </div>
                  </div>
                  <AppointmentActions appointment={a} onUpdated={replace} onError={setError} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
