import { useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import AuthLayout from "../components/AuthLayout";
import Icon from "../components/Icon";

// "Forgot password?": the user types their email and receives a link to choose a new password.
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest("POST", "/auth/forgot-password", { email });
      setSent(data.message);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={handleSubmit} autoComplete="off">
        <h1>Forgot your password?</h1>
        <p className="lead">Enter the email of your account and we'll send you a link to choose a new one.</p>

        {error && (
          <div className="alert alert-error">
            <Icon name="alert" size={16} />
            {error}
          </div>
        )}

        {sent ? (
          <>
            <div className="alert alert-success">
              <Icon name="check" size={16} />
              {sent}
            </div>
            <p className="muted small">
              The link works for 30 minutes. Didn't get it? Check your spam folder, or{" "}
              <button type="button" className="link-button" onClick={() => setSent("")}>
                try again
              </button>
              .
            </p>
          </>
        ) : (
          <>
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

            <button type="submit" className="btn btn-lg btn-block" disabled={loading}>
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </>
        )}

        <p className="auth-switch">
          Remembered it? <Link to="/login">Back to login</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
