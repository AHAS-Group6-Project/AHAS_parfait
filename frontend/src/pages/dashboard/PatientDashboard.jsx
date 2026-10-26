import { useState } from "react";
import { api } from "../../api/client";
import StatCard from "../../components/StatCard";
import StatusBadge from "../../components/StatusBadge";
import { formatDateTime } from "../../utils/format";
import { useAuth } from "../../context/auth-context";
import { useApi } from "../../hooks/useApi";

function minDateTime() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function TriageAgent({ onPick }) {
  const [symptoms, setSymptoms] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!symptoms.trim()) return;
    setLoading(true);
    setError("");
    try {
      setResult(await api.post("/agent/triage", { symptoms }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Triage assistant</h2>
        <span className="pill">Agent</span>
      </div>
      <form onSubmit={handleSubmit} className="stack">
        <label htmlFor="symptoms" className="muted">Describe how you feel. The agent will suggest a specialty.</label>
        <textarea
          id="symptoms"
          rows={3}
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          placeholder="e.g. I've had an itchy rash on my arm for a week"
        />
        <button className="btn btn-primary" disabled={loading || !symptoms.trim()}>
          {loading ? "Thinking..." : "Ask the agent"}
        </button>
      </form>
      {error && <p className="alert alert-error">{error}</p>}
      {result && (
        <div className={`triage-result urgency-${result.urgency}`}>
          <p>
            <strong>{result.specialty}</strong> · urgency <strong>{result.urgency}</strong>
          </p>
          <p>{result.advice}</p>
          {result.urgency !== "high" && result.doctors.length > 0 && (
            <div className="chip-row">
              {result.doctors.map((d) => (
                <button key={d._id} type="button" className="chip" onClick={() => onPick(d, result, symptoms)}>
                  Book {d.name}
                </button>
              ))}
            </div>
          )}
          <small className="muted">{result.disclaimer}</small>
        </div>
      )}
    </section>
  );
}

function BookingForm({ doctors, preset, onBooked }) {
  const [doctorId, setDoctorId] = useState(preset?.doctorId || "");
  const [date, setDate] = useState("");
  const [reason, setReason] = useState(preset?.reason || "");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!doctorId || !date || !reason.trim()) return setError("Choose a doctor, a time and add a reason.");
    setLoading(true);
    try {
      const { appointment } = await api.post("/appointments", {
        doctorId,
        date: new Date(date).toISOString(),
        reason,
        triage: preset?.triage,
      });
      setSuccess(`Booked with ${appointment.doctor.name} on ${formatDateTime(appointment.date)}.`);
      setDate("");
      setReason("");
      onBooked();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card" id="book">
      <h2>Book an appointment</h2>
      <form onSubmit={handleSubmit} className="stack">
        <div className="field">
          <label htmlFor="doctor">Doctor</label>
          <select id="doctor" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            <option value="">Select a doctor</option>
            {doctors.map((d) => (
              <option key={d._id} value={d._id}>{d.name} · {d.specialty}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="date">Date &amp; time</label>
          <input id="date" type="datetime-local" min={minDateTime()} step={1800} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="reason">Reason for visit</label>
          <textarea id="reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {success && <p className="alert alert-success" role="status">{success}</p>}
        <button className="btn btn-primary" disabled={loading}>{loading ? "Booking..." : "Confirm booking"}</button>
      </form>
    </section>
  );
}

export default function PatientDashboard() {
  const { user } = useAuth();
  const stats = useApi("/dashboard/stats");
  const appts = useApi("/appointments");
  const doctors = useApi("/doctors");
  const [preset, setPreset] = useState(null);

  function refresh() {
    stats.reload();
    appts.reload();
  }

  async function cancel(id) {
    if (!window.confirm("Cancel this appointment?")) return;
    try {
      await api.patch(`/appointments/${id}/status`, { status: "cancelled" });
      refresh();
    } catch (err) {
      window.alert(err.message);
    }
  }

  function pickFromAgent(doctor, result, symptoms) {
    setPreset({ key: Date.now(), doctorId: doctor._id, reason: symptoms, triage: result });
    document.getElementById("book")?.scrollIntoView({ behavior: "smooth" });
  }

  const s = stats.data;
  const next = s?.next;

  return (
    <div className="stack-lg">
      <div>
        <h1>Hello, {user.name.split(" ")[0]}</h1>
        <p className="muted">Here is a summary of your care.</p>
      </div>

      <div className="stat-grid">
        <StatCard label="Upcoming" value={s?.upcoming} />
        <StatCard label="Completed visits" value={s?.byStatus.completed} />
        <StatCard
          label="Next appointment"
          value={next ? formatDateTime(next.date) : "None"}
          hint={next ? `${next.doctor.name} · ${next.doctor.specialty}` : "Book one below"}
        />
      </div>

      <div className="grid-2">
        <TriageAgent onPick={pickFromAgent} />
        <BookingForm key={preset?.key} doctors={doctors.data?.doctors || []} preset={preset} onBooked={refresh} />
      </div>

      <section className="card">
        <h2>My appointments</h2>
        {appts.loading && !appts.data ? (
          <p className="muted">Loading...</p>
        ) : appts.data?.appointments.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>When</th><th>Doctor</th><th>Reason</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {appts.data.appointments.map((a) => (
                  <tr key={a._id}>
                    <td>{formatDateTime(a.date)}</td>
                    <td>{a.doctor?.name}<br /><small className="muted">{a.doctor?.specialty}</small></td>
                    <td>{a.reason}{a.notes && <><br /><small className="muted">Note: {a.notes}</small></>}</td>
                    <td><StatusBadge status={a.status} /></td>
                    <td>
                      {["pending", "confirmed"].includes(a.status) && new Date(a.date) > new Date() && (
                        <button className="btn btn-ghost btn-sm" onClick={() => cancel(a._id)}>Cancel</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">No appointments yet. Ask the triage assistant or book directly above.</p>
        )}
      </section>
    </div>
  );
}
