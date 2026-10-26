import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Logo from "../components/Logo";
import { useAuth } from "../context/auth-context";

function passwordProblem(password) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password must include a letter and a number.";
  return null;
}

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.email || !form.password || (!isLogin && !form.name)) {
      setError("Please fill in all fields.");
      return;
    }
    if (!isLogin) {
      const problem = passwordProblem(form.password);
      if (problem) return setError(problem);
      if (form.password !== form.confirm) return setError("Passwords do not match.");
    }

    setLoading(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await register({ name: form.name, email: form.email, password: form.password });
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-side">
        <Logo />
        <div>
          <h2>Care that starts with a conversation.</h2>
          <p>Our triage agent points you to the right specialist, then books you in.</p>
        </div>
        <small>Demo: patient@hospital.test / Password123</small>
      </aside>

      <main className="auth-main">
        <form className="card auth-card" onSubmit={handleSubmit} noValidate>
          <h1>{isLogin ? "Welcome back" : "Create your account"}</h1>
          <p className="muted">{isLogin ? "Log in to manage your appointments." : "Patients can sign up here in under a minute."}</p>

          {!isLogin && (
            <div className="field">
              <label htmlFor="name">Full name</label>
              <input id="name" autoComplete="name" value={form.name} onChange={update("name")} />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" value={form.email} onChange={update("email")} />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="input-group">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={form.password}
                onChange={update("password")}
              />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {!isLogin && <small className="muted">At least 8 characters, with a letter and a number.</small>}
          </div>

          {!isLogin && (
            <div className="field">
              <label htmlFor="confirm">Confirm password</label>
              <input
                id="confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={form.confirm}
                onChange={update("confirm")}
              />
            </div>
          )}

          {error && <p className="alert alert-error" role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? "Please wait..." : isLogin ? "Log in" : "Create account"}
          </button>

          <p className="muted center">
            {isLogin ? "No account? " : "Already registered? "}
            <Link to={isLogin ? "/register" : "/login"} state={location.state}>
              {isLogin ? "Create one" : "Log in"}
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
