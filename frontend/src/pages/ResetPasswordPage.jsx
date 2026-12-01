import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import AuthLayout from "../components/AuthLayout";
import Icon from "../components/Icon";

// Opened from the link in the password reset email: /reset-password?token=...
export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Read the token once, then remove it from the address bar so it doesn't stay in the
  // browser history or get shared by accident.
  const [token] = useState(() => searchParams.get("token") || "");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    window.history.replaceState(null, "", "/reset-password");
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The two passwords don't match");
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest("POST", "/auth/reset-password", { token, password });
      navigate("/login", { state: { message: data.message } });
    } catch (err) {
      setError(err.message);
      setPassword("");
      setConfirm("");
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout>
        <div className="auth-form">
          <h1>Invalid link</h1>
          <div className="alert alert-error">
            <Icon name="alert" size={16} />
            This reset link is incomplete. Please ask for a new one.
          </div>
          <Link to="/forgot-password" className="btn btn-lg btn-block">
            Get a new link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={handleSubmit} autoComplete="off">
        <h1>Choose a new password</h1>
        <p className="lead">After this, every device logged in to your account will be logged out.</p>

        {error && (
          <div className="alert alert-error">
            <Icon name="alert" size={16} />
            {error}
          </div>
        )}

        <div className="field">
          <label htmlFor="password">New password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}"
            title="At least 8 characters, with at least one letter and one number"
            required
          />
          <span className="hint">At least 8 characters, with letters and numbers.</span>
        </div>

        <div className="field">
          <label htmlFor="confirm">Confirm new password</label>
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn btn-lg btn-block" disabled={loading}>
          {loading ? "Saving..." : "Save new password"}
        </button>

        <p className="auth-switch">
          Link expired? <Link to="/forgot-password">Get a new one</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
