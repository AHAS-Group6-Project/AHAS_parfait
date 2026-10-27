import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("patient");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false); // true while waiting for the server

  // Already logged in? Skip the register page.
  if (user) return <Navigate to="/dashboard" />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register(name, email, password, role);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <p className="app-name">AHAS</p>
      <h1>Create an account</h1>
      <p className="subtitle">Register as a patient or a doctor.</p>

      {error && <p className="error">{error}</p>}

      <label>Full name</label>
      <input placeholder="e.g. Jane Doe" value={name} onChange={(e) => setName(e.target.value)} required />

      <label>Email</label>
      <input
        type="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />

      <label>Password</label>
      <input
        type="password"
        placeholder="At least 6 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        minLength={6}
        required
      />

      <label>I am a</label>
      <select value={role} onChange={(e) => setRole(e.target.value)}>
        <option value="patient">Patient</option>
        <option value="doctor">Doctor</option>
      </select>

      <button type="submit" disabled={loading}>
        {loading ? "Creating account..." : "Register"}
      </button>

      <p className="center">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}
