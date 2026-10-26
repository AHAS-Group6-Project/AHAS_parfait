import { useState } from "react";
import { api } from "../../api/client";
import StatCard from "../../components/StatCard";
import StatusBadge from "../../components/StatusBadge";
import { formatDateTime } from "../../utils/format";
import { useAuth } from "../../context/auth-context";
import { useApi } from "../../hooks/useApi";

const FILTERS = ["upcoming", "pending", "confirmed", "completed", "cancelled", "all"];

function queryFor(filter) {
  if (filter === "upcoming") return "/appointments?upcoming=true";
  if (filter === "all") return "/appointments";
  return `/appointments?status=${filter}`;
}

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [filter, setFilter] = useState("upcoming");
  const stats = useApi("/dashboard/stats");
  const appts = useApi(queryFor(filter));

  async function setStatus(appt, status) {
    let notes;
    if (status === "completed") {
      notes = window.prompt("Visit notes (optional)", appt.notes || "");
      if (notes === null) return;
    }
    try {
      await api.patch(`/appointments/${appt._id}/status`, { status, notes });
      stats.reload();
      appts.reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  const s = stats.data;

  return (
    <div className="stack-lg">
      <div>
        <h1>Good day, {user.name}</h1>
        <p className="muted">{user.specialty} · your schedule at a glance.</p>
      </div>

      <div className="stat-grid">
        <StatCard label="Today" value={s?.today} hint="active appointments" />
        <StatCard label="Next 7 days" value={s?.thisWeek} />
        <StatCard label="Awaiting confirmation" value={s?.byStatus.pending} />
        <StatCard label="Patients seen" value={s?.patients} />
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Appointments</h2>
          <div className="segmented" role="tablist">
            {FILTERS.map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>
                {f}
              </button>
            ))}
          </div>
        </div>

        {appts.error && <p className="alert alert-error">{appts.error}</p>}
        {appts.data?.appointments.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>When</th><th>Patient</th><th>Reason</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {appts.data.appointments.map((a) => (
                  <tr key={a._id}>
                    <td>{formatDateTime(a.date)}</td>
                    <td>{a.patient?.name}<br /><small className="muted">{a.patient?.email}</small></td>
                    <td>
                      {a.reason}
                      {a.triage?.urgency && <><br /><small className={`urgency-text urgency-${a.triage.urgency}`}>Agent: {a.triage.specialty}, {a.triage.urgency} urgency</small></>}
                    </td>
                    <td><StatusBadge status={a.status} /></td>
                    <td className="actions">
                      {a.status === "pending" && <button className="btn btn-primary btn-sm" onClick={() => setStatus(a, "confirmed")}>Confirm</button>}
                      {a.status === "confirmed" && <button className="btn btn-primary btn-sm" onClick={() => setStatus(a, "completed")}>Complete</button>}
                      {["pending", "confirmed"].includes(a.status) && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(a, "cancelled")}>Cancel</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{appts.loading ? "Loading..." : `No ${filter === "all" ? "" : filter} appointments.`}</p>
        )}
      </section>
    </div>
  );
}
