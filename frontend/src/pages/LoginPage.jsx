import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import Icon from "../components/Icon";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { user, login, verifyTwoFactor } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("password"); // "password", then "code" if 2FA is on
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false); // true while waiting for the server

  // A message passed by another page, e.g. "Your password was changed" after a reset.
  const notice = location.state?.message;

  // Already logged in? Skip the login page.
  if (user) return <Navigate to="/dashboard" />;

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setError("");
    setLoading(true);
    try {
      const result = await login(email, password);
      setPassword(""); // not needed any more
      if (result.twoFactorRequired) {
        setStep("code");
        setLoading(false);
        return;
      }
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
      setPassword(""); // never leave a wrong password in the form
      setLoading(false);
    }
  }

  async function handleCode(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await verifyTwoFactor(code);
      // A backup code was used: send the user to the Security page to see how many are left.
      if (data.backupCodesLeft !== undefined) {
        navigate("/dashboard/security", { state: { backupCodesLeft: data.backupCodesLeft } });
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      setError(err.message);
      setCode("");
      setLoading(false);
      // The half-way login lasts 5 minutes: after that, start again from the password.
      if (err.message.includes("expired")) setStep("password");
    }
  }

  if (step === "code") {
    return (
      <AuthLayout>
        <form className="auth-form" onSubmit={handleCode} autoComplete="off">
          <h1>Two-step verification</h1>
          <p className="lead">Open your authenticator app and enter the 6-digit code for CHAS.</p>

          {error && (
            <div className="alert alert-error">
              <Icon name="alert" size={16} />
              {error}
            </div>
          )}

          <div className="field">
            <label htmlFor="code">Verification code</label>
            <input
              id="code"
              className="code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              maxLength={9}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoFocus
              required
            />
            <span className="hint">Lost your phone? Enter one of your backup codes instead (like a1b2-c3d4).</span>
          </div>

          <button type="submit" className="btn btn-lg btn-block" disabled={loading}>
            {loading ? "Checking..." : "Verify"}
          </button>

          <p className="auth-switch">
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setStep("password");
                setCode("");
                setError("");
              }}
            >
              Back to login
            </button>
          </p>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      {/* autoComplete="off": ask the browser not to fill in or remember these fields */}
      <form className="auth-form" onSubmit={handleSubmit} autoComplete="off">
        <h1>Log in</h1>
        <p className="lead">Welcome back. Enter your details to access your account.</p>

        {notice && !error && (
          <div className="alert alert-success">
            <Icon name="check" size={16} />
            {notice}
          </div>
        )}

        {error && (
          <div className="alert alert-error">
            <Icon name="alert" size={16} />
            {error}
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
          <div className="field-label-row">
            <label htmlFor="password">Password</label>
            <Link to="/forgot-password" className="small">
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            type="password"
            placeholder="Your password"
            autoComplete="new-password" // browsers ignore "off" on passwords, but don't fill a "new" password
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn btn-lg btn-block" disabled={loading}>
          {loading ? "Logging in..." : "Log in"}
        </button>

        <p className="auth-switch">
          Don't have an account? <Link to="/register">Create one</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
