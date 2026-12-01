import { useEffect, useState } from "react";
import { apiRequest } from "../../api";
import Icon from "../../components/Icon";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { initials } from "../../utils";

const EMPTY_FORM = { name: "", email: "", password: "", role: "doctor", specialty: "" };

// Admin page: list, add and delete users.
export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [specialties, setSpecialties] = useState([]);
  const [filter, setFilter] = useState("all");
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
      (filter === "all" || u.role === filter) &&
      (u.name + " " + u.email).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Users</h2>
          <p>Add doctors and administrators, or remove accounts.</p>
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
            {["all", "patient", "doctor", "admin"].map((role) => (
              <button key={role} className={filter === role ? "tab active" : "tab"} onClick={() => setFilter(role)}>
                {role === "all" ? "All" : role.charAt(0).toUpperCase() + role.slice(1) + "s"}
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
                <th>2FA</th>
                <th>Joined</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => (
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
                  <td className="muted">{u.twoFactorEnabled ? "On" : "Off"}</td>
                  <td className="muted">{new Date(u.createdAt).toLocaleDateString("en-GB")}</td>
                  <td>
                    {/* An admin can't delete their own account */}
                    {u._id !== me.id && (
                      <div className="cell-actions">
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
              ))}
            </tbody>
          </table>
        </div>
        {shown.length === 0 && <p className="empty">No user matches your search.</p>}
      </div>
    </>
  );
}
