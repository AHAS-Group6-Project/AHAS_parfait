import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import AuthLayout from "../components/AuthLayout";
import Icon from "../components/Icon";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState("patient");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [specialties, setSpecialties] = useState([]); // list for the doctor's dropdown
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Load the list of specialties once, for doctors.
  useEffect(() => {
    apiRequest("GET", "/specialties")
      .then((data) => setSpecialties(data.specialties))
      .catch(() => setSpecialties([]));
  }, []);

  // Already logged in? Skip the register page.
  if (user) return <Navigate to="/dashboard" />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register({ name, email, password, role, specialty });
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
      setPassword(""); // don't leave the password in the form
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      {/* autoComplete="off": ask the browser not to fill in or remember these fields */}
      <form className="auth-form" onSubmit={handleSubmit} autoComplete="off">
        <h1>Create your account</h1>
        <p className="lead">Book and manage hospital appointments online.</p>

        {error && (
          <div className="alert alert-error">
            <Icon name="alert" size={16} />
            {error}
          </div>
        )}

        <div className="field">
          <label>I am registering as</label>
          <div className="segmented">
            <button type="button" className={role === "patient" ? "active" : ""} onClick={() => setRole("patient")}>
              Patient
            </button>
            <button type="button" className={role === "doctor" ? "active" : ""} onClick={() => setRole("doctor")}>
              Doctor
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="name">Full name</label>
          <input
            id="name"
            placeholder={role === "doctor" ? "Dr. Jane Doe" : "Jane Doe"}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        {/* Only doctors choose a specialty */}
        {role === "doctor" && (
          <div className="field">
            <label htmlFor="specialty">Specialty</label>
            <select id="specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} required>
              <option value="">Choose your specialty</option>
              {specialties.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            placeholder="Create a password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            // At least one letter and one number (the server checks the same rule)
            pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}"
            title="At least 8 characters, with at least one letter and one number"
            required
          />
          <span className="hint">At least 8 characters, with letters and numbers.</span>
        </div>

        <button type="submit" className="btn btn-lg btn-block" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
