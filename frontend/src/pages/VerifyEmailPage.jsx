import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import AuthLayout from "../components/AuthLayout";
import Icon from "../components/Icon";
import { useAuth } from "../context/AuthContext";

// Opened from the link in the welcome email: /verify-email?token=...
// It confirms the address straight away, without a button to click.
export default function VerifyEmailPage() {
  const { user, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState("checking"); // "checking", "done" or "error"
  const [message, setMessage] = useState("");
  const started = useRef(false); // React runs effects twice in development: send the request only once

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const token = searchParams.get("token") || "";
    window.history.replaceState(null, "", "/verify-email"); // don't keep the token in the address bar

    apiRequest("POST", "/auth/verify-email", { token })
      .then((data) => {
        setMessage(data.message);
        setStatus("done");
        refreshUser(); // if logged in on this browser, the "confirm your email" banner disappears
      })
      .catch((err) => {
        setMessage(err.message);
        setStatus("error");
      });
  }, [searchParams, refreshUser]);

  return (
    <AuthLayout>
      <div className="auth-form">
        <h1>Email confirmation</h1>

        {status === "checking" && <p className="lead">Confirming your email address...</p>}

        {status === "done" && (
          <div className="alert alert-success">
            <Icon name="check" size={16} />
            {message}
          </div>
        )}

        {status === "error" && (
          <div className="alert alert-error">
            <Icon name="alert" size={16} />
            {message}
          </div>
        )}

        {status !== "checking" && (
          <Link to={user ? "/dashboard" : "/login"} className="btn btn-lg btn-block">
            {user ? "Go to my dashboard" : "Log in"}
          </Link>
        )}
      </div>
    </AuthLayout>
  );
}
