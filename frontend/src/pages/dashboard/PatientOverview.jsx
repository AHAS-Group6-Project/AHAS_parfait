import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api";
import Icon from "../../components/Icon";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { formatDate, greeting, initials, isUpcoming } from "../../utils";

export default function PatientOverview() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState(null); // null = still loading
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("GET", "/appointments")
      .then((data) => setAppointments(data.appointments))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!appointments) return <p className="loading">Loading...</p>;

  // The API returns appointments sorted by date and time, so the first upcoming one is the next one.
  const upcoming = appointments.filter(isUpcoming);
  const next = upcoming[0];
  const pending = upcoming.filter((a) => a.status === "pending").length;
  const completed = appointments.filter((a) => a.status === "completed").length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>
            {greeting()}, {user.name.split(" ")[0]}
          </h2>
          <p>Here is an overview of your appointments.</p>
        </div>
        <Link to="/dashboard/book" className="btn">
          <Icon name="plus" size={16} /> Book an appointment
        </Link>
      </div>

      <div className="stats stats-3">
        <div className="stat">
          <div className="stat-label">Upcoming appointments</div>
          <div className="stat-value">{upcoming.length}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Awaiting confirmation</div>
          <div className="stat-value">{pending}</div>
        </div>
        <div className="stat">
          <div className="stat-label">Completed visits</div>
          <div className="stat-value">{completed}</div>
        </div>
      </div>

      <div className="grid-main">
        <div>
          <div className="card highlight">
            <div className="card-header">
              <h3>Next appointment</h3>
              {next && <StatusBadge value={next.status} />}
            </div>
            {next ? (
              <div className="next-appointment">
                <div>
                  <div className="when">
                    {formatDate(next.date)}, {next.time}
                  </div>
                  <p className="muted">{next.reason}</p>
                </div>
                <div className="person">
                  <div className="avatar">{initials(next.doctor.name)}</div>
                  <div>
                    <div className="person-name">{next.doctor.name}</div>
                    <div className="person-sub">{next.doctor.specialty}</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="empty">
                <strong>No upcoming appointment</strong>
                Chat with the booking chatbot to find the right doctor.
                <div>
                  <Link to="/dashboard/book" className="btn btn-sm">
                    Book now
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <h3>Upcoming</h3>
              <Link to="/dashboard/appointments" className="small">
                View all
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="muted">Nothing scheduled.</p>
            ) : (
              <ul className="list">
                {upcoming.slice(0, 5).map((a) => (
                  <li className="list-item" key={a._id}>
                    <div>
                      <div className="person-name">{a.doctor.name}</div>
                      <div className="person-sub">
                        {formatDate(a.date)}, {a.time} &middot; {a.doctor.specialty}
                      </div>
                    </div>
                    <StatusBadge value={a.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Quick actions</h3>
          </div>
          <div className="quick-actions">
            <Link to="/dashboard/book" className="quick-action">
              <span className="feature-icon">
                <Icon name="chat" />
              </span>
              <div>
                <div className="person-name">
                  Chat with the chatbot <span className="badge badge-soon">Coming soon</span>
                </div>
                <div className="person-sub">Describe your symptoms and book</div>
              </div>
            </Link>
            <Link to="/dashboard/doctors" className="quick-action">
              <span className="feature-icon">
                <Icon name="doctor" />
              </span>
              <div>
                <div className="person-name">Find a doctor</div>
                <div className="person-sub">Browse doctors by specialty</div>
              </div>
            </Link>
            <Link to="/dashboard/appointments" className="quick-action">
              <span className="feature-icon">
                <Icon name="calendar" />
              </span>
              <div>
                <div className="person-name">My appointments</div>
                <div className="person-sub">Track or cancel a visit</div>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
