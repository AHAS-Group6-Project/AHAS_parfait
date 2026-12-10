import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRequest } from "../../api";
import Icon from "../../components/Icon";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { initials } from "../../utils";

const EMPTY_FORM = { name: "", email: "", password: "", role: "doctor", specialty: "" };

// Tabs above the table: by role, plus doctors waiting for approval.
const FILTERS = [
  { key: "all", label: "All" },
  { key: "patient", label: "Patients" },
  { key: "doctor", label: "Doctors" },
  { key: "admin", label: "Admins" },
  { key: "pending", label: "Waiting approval" },
];

// Admin page: list, add, edit, approve, disable and delete users.
export default function Users() {
  const { user: me } = useAuth();
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState(null);
  const [specialties, setSpecialties] = useState([]);
  const [filter, setFilter] = useState(searchParams.get("filter") || "all");
  const [editing, setEditing] = useState(null); // { id, role, specialty } while changing a role
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    Promise.all([apiRequest("GET", "/users"), apiRequest("GET", "/specialties")])
      .then(([userData, specialtyData]) => {
        setUsers(userData.users);
        setSpecialties(specialtyData.specialties);
      })
      .catch((err) => setError(err.message));
  }, []);

  // Update one field of the form, e.g. updateForm("email", "a@b.com").
  function updateForm(field, value) {
    setForm({ ...form, [field]: value });
  }

  async function handleCreate(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest("POST", "/users", form);
      setUsers([{ ...data.user, createdAt: new Date().toISOString() }, ...users]);
      setSuccess(`${data.user.name} was added as ${data.user.role}.`);
      setForm(EMPTY_FORM);
      setShowForm(false);
    } catch (err) {
      setError(err.message);
    }
  }

  // Sends a change for one user (role, specialty, approved or disabled) and updates the table.
  async function updateUser(user, changes, message) {
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest("PATCH", `/users/${user._id}`, changes);
      setUsers(users.map((u) => (u._id === user._id ? { ...u, ...data.user } : u)));
      setSuccess(message);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  function handleApprove(user) {
    updateUser(user, { approved: true }, `${user.name} is approved: patients can now book them.`);
  }

  function handleToggleDisabled(user) {
    if (!user.disabled && !window.confirm(`Disable ${user.name}? They will be logged out and can't log in again until you enable the account.`)) {
      return;
    }
    updateUser(
      user,
      { disabled: !user.disabled },
      user.disabled ? `${user.name} can log in again.` : `${user.name} was disabled and logged out.`
    );
  }

  async function handleSaveRole(event, user) {
    event.preventDefault();
    const changes = { role: editing.role };
    if (editing.role === "doctor") changes.specialty = editing.specialty;
    if (await updateUser(user, changes, `${user.name} is now ${editing.role === "admin" ? "an admin" : "a " + editing.role}.`)) {
      setEditing(null);
    }
  }

  // For a user who lost their phone and their backup codes. Check who is asking first!
  async function handleResetTwoFactor(user) {
    if (
      !window.confirm(
        `Turn off two-factor authentication for ${user.name}? Only do this after checking, in person or by phone, that they really asked for it.`
      )
    ) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      await apiRequest("DELETE", `/users/${user._id}/2fa`);
      setUsers(users.map((u) => (u._id === user._id ? { ...u, twoFactorEnabled: false } : u)));
      setSuccess(`Two-factor authentication was turned off for ${user.name}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(user) {
    if (!window.confirm(`Delete ${user.name}? Their appointments will also be deleted.`)) return;
    setError("");
    setSuccess("");
    try {
      await apiRequest("DELETE", `/users/${user._id}`);
      setUsers(users.filter((u) => u._id !== user._id));
      setSuccess(`${user.name} was deleted.`);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!users) return error ? <div className="alert alert-error">{error}</div> : <p className="loading">Loading...</p>;

  const shown = users.filter(
    (u) =>
      (filter === "all" ||
        (filter === "pending" ? u.role === "doctor" && u.approved === false : u.role === filter)) &&
      (u.name + " " + u.email).toLowerCase().includes(search.toLowerCase())
  );

  const pendingCount = users.filter((u) => u.role === "doctor" && u.approved === false).length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Users</h2>
          <p>Add users, approve new doctors, change roles, and disable or remove accounts.</p>
        </div>
        <button className="btn" onClick={() => setShowForm(!showForm)}>
          <Icon name="plus" size={16} /> {showForm ? "Close" : "Add user"}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {showForm && (
        <form className="card" onSubmit={handleCreate} autoComplete="off">
          <div className="card-header">
            <h3>New user</h3>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="new-name">Full name</label>
              <input
                id="new-name"
                autoComplete="off"
                value={form.name}
                onChange={(e) => updateForm("name", e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="new-email">Email</label>
              <input
                id="new-email"
                type="email"
                autoComplete="off"
                value={form.email}
                onChange={(e) => updateForm("email", e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="new-password">Temporary password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}"
                title="At least 8 characters, with at least one letter and one number"
                value={form.password}
                onChange={(e) => updateForm("password", e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="new-role">Role</label>
              <select id="new-role" value={form.role} onChange={(e) => updateForm("role", e.target.value)}>
                <option value="doctor">Doctor</option>
                <option value="admin">Administrator</option>
                <option value="patient">Patient</option>
              </select>
            </div>
            {form.role === "doctor" && (
              <div className="field">
                <label htmlFor="new-specialty">Specialty</label>
                <select
                  id="new-specialty"
                  value={form.specialty}
                  onChange={(e) => updateForm("specialty", e.target.value)}
                  required
                >
                  <option value="">Choose a specialty</option>
                  {specialties.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <button type="submit" className="btn">
            Create user
          </button>
        </form>
      )}

      <div className="card">
        <div className="card-header">
          <div className="tabs" style={{ marginBottom: 0, borderBottom: "none" }}>
            {FILTERS.map((f) => (
              <button key={f.key} className={filter === f.key ? "tab active" : "tab"} onClick={() => setFilter(f.key)}>
                {f.label}
                {f.key === "pending" && pendingCount > 0 && ` (${pendingCount})`}
              </button>
            ))}
          </div>
          <input
            style={{ maxWidth: 260 }}
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Specialty</th>
                <th>Status</th>
                <th>2FA</th>
                <th>Joined</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((u) =>
                editing?.id === u._id ? (
                  // Changing this user's role: the row becomes a small form.
                  <tr key={u._id}>
                    <td colSpan={7}>
                      <form className="inline-form" onSubmit={(e) => handleSaveRole(e, u)}>
                        <strong>{u.name}</strong>
                        <select
                          aria-label="Role"
                          value={editing.role}
                          onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                        >
                          <option value="patient">Patient</option>
                          <option value="doctor">Doctor</option>
                          <option value="admin">Administrator</option>
                        </select>
                        {editing.role === "doctor" && (
                          <select
                            aria-label="Specialty"
                            value={editing.specialty}
                            onChange={(e) => setEditing({ ...editing, specialty: e.target.value })}
                            required
                          >
                            <option value="">Choose a specialty</option>
                            {specialties.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        )}
                        <button type="submit" className="btn btn-sm">
                          Save
                        </button>
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditing(null)}>
                          Cancel
                        </button>
                      </form>
                    </td>
                  </tr>
                ) : (
                  <tr key={u._id}>
                    <td>
                      <div className="person">
                        <div className="avatar">{initials(u.name)}</div>
                        <div>
                          <div className="person-name">{u.name}</div>
                          <div className="person-sub">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <StatusBadge value={u.role} />
                    </td>
                    <td className="muted">{u.specialty || "-"}</td>
                    <td>
                      <div className="status-list">
                        {u.disabled && <span className="badge badge-cancelled">Disabled</span>}
                        {u.role === "doctor" && u.approved === false && (
                          <span className="badge badge-pending">Awaiting approval</span>
                        )}
                        {u.emailVerified === false && <span className="badge badge-pending">Email not confirmed</span>}
                        {!u.disabled && u.approved !== false && u.emailVerified !== false && (
                          <span className="badge badge-confirmed">Active</span>
                        )}
                      </div>
                    </td>
                    <td className="muted">{u.twoFactorEnabled ? "On" : "Off"}</td>
                    <td className="muted">{new Date(u.createdAt).toLocaleDateString("en-GB")}</td>
                    <td>
                      {/* An admin can't change, disable or delete their own account */}
                      {u._id !== me.id && (
                        <div className="cell-actions">
                          {u.role === "doctor" && u.approved === false && (
                            <button className="btn btn-sm" onClick={() => handleApprove(u)}>
                              Approve
                            </button>
                          )}
                          <button
                            className="btn btn-sm btn-outline"
                            onClick={() => setEditing({ id: u._id, role: u.role, specialty: u.specialty || "" })}
                          >
                            Change role
                          </button>
                          <button className="btn btn-sm btn-outline" onClick={() => handleToggleDisabled(u)}>
                            {u.disabled ? "Enable" : "Disable"}
                          </button>
                          {u.twoFactorEnabled && (
                            <button className="btn btn-sm btn-outline" onClick={() => handleResetTwoFactor(u)}>
                              Reset 2FA
                            </button>
                          )}
                          <button className="btn btn-sm btn-danger" onClick={() => handleDelete(u)}>
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
        {shown.length === 0 && <p className="empty">No user matches your search.</p>}
      </div>
    </>
  );
}
