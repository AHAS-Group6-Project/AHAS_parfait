import { useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";

// The buttons to change an appointment's status. Each role only gets the buttons it is allowed to use
// (the backend checks the same rules again).
// onUpdated(appointment) is called with the updated appointment so the page can refresh its list.
export default function AppointmentActions({ appointment, onUpdated, onError }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  const isOpen = appointment.status === "pending" || appointment.status === "confirmed";
  if (!isOpen) return null; // completed and cancelled appointments can't change anymore

  async function changeStatus(status) {
    let notes;
    if (status === "cancelled" && !window.confirm("Cancel this appointment?")) return;
    if (status === "completed") {
      notes = window.prompt("Notes for the patient (optional):", "");
      if (notes === null) return; // the doctor clicked "Cancel" in the prompt
    }

    setBusy(true);
    try {
      const data = await apiRequest("PATCH", `/appointments/${appointment._id}/status`, { status, notes });
      onUpdated(data.appointment);
    } catch (err) {
      onError(err.message);
    }
    setBusy(false);
  }

  return (
    <div className="cell-actions">
      {user.role === "doctor" && appointment.status === "pending" && (
        <button className="btn btn-sm" disabled={busy} onClick={() => changeStatus("confirmed")}>
          Confirm
        </button>
      )}
      {user.role === "doctor" && appointment.status === "confirmed" && (
        <button className="btn btn-sm" disabled={busy} onClick={() => changeStatus("completed")}>
          Complete
        </button>
      )}
      <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => changeStatus("cancelled")}>
        {user.role === "doctor" && appointment.status === "pending" ? "Decline" : "Cancel"}
      </button>
    </div>
  );
}
