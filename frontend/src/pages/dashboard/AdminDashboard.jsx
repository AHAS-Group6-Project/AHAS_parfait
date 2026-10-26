import { useState } from "react";
import { api } from "../../api/client";
import StatCard from "../../components/StatCard";
import StatusBadge from "../../components/StatusBadge";
import { formatDateTime } from "../../utils/format";
import { useApi } from "../../hooks/useApi";

const EMPTY_STAFF = { name: "", email: "", password: "", role: "doctor", specialty: "" };

function BookingsChart({ days }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <figure className="bar-chart">
      <div className="bars" aria-hidden="true">
        {days.map((d) => {
          const label = new Date(d.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" });
          return (
            <div key={d.date} className="bar-col" tabIndex={0}>
              <span className="bar-tip">{label}: {d.count}</span>
              <div className="bar" style={{ height: `${(d.count / max) * 100}%` }} />
              <span className="bar-label">{label}</span>
            </div>
          );
        })}
      </div>
      <table className="sr-only">
        <caption>Bookings created per day, last 7 days</caption>
        <tbody>
          {days.map((d) => <tr key={d.date}><th>{d.date}</th><td>{d.count}</td></tr>)}
        </tbody>
      </table>
    </figure>
  );
}

function AddStaffForm({ specialties, onCreated }) {
  const [form, setForm] = useState(EMPTY_STAFF);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.post("/users", form);
      setForm(EMPTY_STAFF);
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <div className="grid-2 tight">
        <div className="field"><label htmlFor="s-name">Name</label><input id="s-name" value={form.name} onChange={update("name")} /></div>
        <div className="field"><label htmlFor="s-email">Email</label><input id="s-email" type="email" value={form.email} onChange={update("email")} /></div>
        <div className="field">
          <label htmlFor="s-role">Role</label>
          <select id="s-role" value={form.role} onChange={update("role")}>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        {form.role === "doctor" && (
          <div className="field">
            <label htmlFor="s-spec">Specialty</label>
            <select id="s-spec" value={form.specialty} onChange={update("specialty")}>
              <option value="">Select</option>
              {specialties.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        )}
        <div className="field"><label htmlFor="s-pass">Temporary password</label><input id="s-pass" type="text" value={form.password} onChange={update("password")} /></div>
      </div>
      {error && <p className="alert alert-error">{error}</p>}
      <button className="btn btn-primary" disabled={loading}>{loading ? "Creating..." : "Add staff member"}</button>
    </form>
  );
}

export default function AdminDashboard() {
  const stats = useApi("/dashboard/stats");
  const users = useApi("/users");
  const appts = useApi("/appointments?limit=10");
  const doctors = useApi("/doctors");

  async function toggleActive(u) {
    try {
      await api.patch(`/users/${u._id}/active`, { isActive: !u.isActive });
      users.reload();
    } catch (err) {
      window.alert(err.message);
    }
  }

  const s = stats.data;

  return (
    <div className="stack-lg">
      <div>
        <h1>Hospital overview</h1>
        <p className="muted">Bookings, staff and patients across MediAgent.</p>
      </div>

      <div className="stat-grid">
        <StatCard label="Patients" value={s?.users.patient} />
        <StatCard label="Doctors" value={s?.users.doctor} />
        <StatCard label="Pending bookings" value={s?.byStatus.pending} />
        <StatCard label="Completed visits" value={s?.byStatus.completed} />
      </div>

      <div className="grid-2">
        <section className="card">
          <h2>New bookings · last 7 days</h2>
          {s ? <BookingsChart days={s.last7Days} /> : <p className="muted">Loading...</p>}
        </section>
        <section className="card">
          <h2>Add staff</h2>
          <AddStaffForm specialties={doctors.data?.specialties || []} onCreated={() => { users.reload(); stats.reload(); }} />
        </section>
      </div>

      <section className="card">
        <h2>Recent appointments</h2>
        {appts.data?.appointments.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>When</th><th>Patient</th><th>Doctor</th><th>Status</th></tr></thead>
              <tbody>
                {appts.data.appointments.map((a) => (
                  <tr key={a._id}>
                    <td>{formatDateTime(a.date)}</td>
                    <td>{a.patient?.name}</td>
                    <td>{a.doctor?.name}</td>
                    <td><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">No appointments yet.</p>
        )}
      </section>

      <section className="card">
        <h2>Users</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th /></tr></thead>
            <tbody>
              {users.data?.users.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td className="role-tag">{u.role}{u.specialty ? ` · ${u.specialty}` : ""}</td>
                  <td>{u.isActive ? "Active" : "Disabled"}</td>
                  <td>
                    {u.role !== "admin" && (
                      <button className="btn btn-ghost btn-sm" onClick={() => toggleActive(u)}>
                        {u.isActive ? "Disable" : "Enable"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
