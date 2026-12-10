import { useState } from "react";
import { useLocation } from "react-router-dom";
import { apiRequest } from "../../api";
import Icon from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";

// Every user's security settings: turn two-factor authentication on or off.
export default function Security() {
  const { user, setUser } = useAuth();
  const location = useLocation();
  const backupCodesLeft = location.state?.backupCodesLeft; // set after a login with a backup code

  const [setup, setSetup] = useState(null); // { qrCode, secret } while setting up
  const [backupCodes, setBackupCodes] = useState(null); // shown once, right after turning it on
  const [showDisable, setShowDisable] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Wraps a server call: clears messages, shows errors, and blocks double clicks.
  async function run(action) {
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  function startSetup() {
    run(async () => {
      setSetup(await apiRequest("POST", "/auth/2fa/setup"));
      setCode("");
    });
  }

  function confirmSetup(event) {
    event.preventDefault();
    run(async () => {
      try {
        const data = await apiRequest("POST", "/auth/2fa/enable", { code });
        setUser(data.user);
        setBackupCodes(data.backupCodes);
        setSetup(null);
        setCode("");
        setSuccess("Two-factor authentication is on.");
      } catch (err) {
        setCode("");
        throw err;
      }
    });
  }

  function disable(event) {
    event.preventDefault();
    run(async () => {
      try {
        const data = await apiRequest("POST", "/auth/2fa/disable", { password, code });
        setUser(data.user);
        setShowDisable(false);
        setBackupCodes(null);
        setSuccess("Two-factor authentication is off.");
      } finally {
        setPassword("");
        setCode("");
      }
    });
  }

  function downloadBackupCodes() {
    const text = `CHAS backup codes for ${user.email}\nEach code can be used once.\n\n${backupCodes.join("\n")}\n`;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    link.download = "chas-backup-codes.txt";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Security</h2>
          <p>Protect your account with a second step when you log in.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}
      {backupCodesLeft !== undefined && !backupCodes && (
        <div className="alert alert-warning">
          <Icon name="alert" size={16} />
          You logged in with a backup code. You have {backupCodesLeft} left.
          {backupCodesLeft <= 2 && " To get new ones, turn two-factor authentication off and on again."}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3>Two-factor authentication</h3>
          <span className={user.twoFactorEnabled ? "badge badge-confirmed" : "badge badge-cancelled"}>
            {user.twoFactorEnabled ? "On" : "Off"}
          </span>
        </div>

        <p className="muted">
          When it's on, logging in needs your password <strong>and</strong> a 6-digit code from an authenticator app
          on your phone (Google Authenticator, Microsoft Authenticator, Authy...). Someone who learns your password
          still can't get in.
        </p>

        {/* Off, not started */}
        {!user.twoFactorEnabled && !setup && (
          <button className="btn" onClick={startSetup} disabled={loading}>
            <Icon name="shield" size={16} /> Set up two-factor authentication
          </button>
        )}

        {/* Setting up: scan the QR code, then type a code */}
        {!user.twoFactorEnabled && setup && (
          <form className="twofa-setup" onSubmit={confirmSetup} autoComplete="off">
            <ol className="twofa-steps">
              <li>Install an authenticator app on your phone.</li>
              <li>In the app, add an account and scan this QR code.</li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
            <div className="twofa-qr">
              <img src={setup.qrCode} alt="QR code to scan with your authenticator app" width={180} height={180} />
              <div>
                <p className="small muted">Can't scan it? Type this key in the app instead:</p>
                <code className="twofa-secret">{setup.secret.match(/.{1,4}/g).join(" ")}</code>
              </div>
            </div>
            <div className="field" style={{ maxWidth: 220 }}>
              <label htmlFor="setup-code">Code from the app</label>
              <input
                id="setup-code"
                className="code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                maxLength={6}
                pattern="\d{6}"
                title="The 6 digits shown in the app"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                required
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn" disabled={loading}>
                Turn on
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setSetup(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Just turned on: show the backup codes once */}
        {backupCodes && (
          <div className="twofa-backup">
            <div className="alert alert-warning">
              <Icon name="alert" size={16} />
              Save these backup codes somewhere safe. Each one lets you log in once if you lose your phone. They
              won't be shown again.
            </div>
            <ul className="backup-codes">
              {backupCodes.map((c) => (
                <li key={c}>
                  <code>{c}</code>
                </li>
              ))}
            </ul>
            <div className="form-actions">
              <button className="btn btn-outline" onClick={downloadBackupCodes}>
                Download codes
              </button>
              <button className="btn btn-ghost" onClick={() => setBackupCodes(null)}>
                I saved them
              </button>
            </div>
          </div>
        )}

        {/* On: offer to turn it off */}
        {user.twoFactorEnabled && !backupCodes && !showDisable && (
          <button className="btn btn-outline" onClick={() => setShowDisable(true)}>
            Turn off
          </button>
        )}

        {user.twoFactorEnabled && showDisable && (
          <form className="twofa-disable" onSubmit={disable} autoComplete="off">
            <div className="field">
              <label htmlFor="disable-password">Your password</label>
              <input
                id="disable-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="disable-code">Code from the app (or a backup code)</label>
              <input
                id="disable-code"
                className="code-input"
                autoComplete="one-time-code"
                maxLength={9}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-danger" disabled={loading}>
                Turn off two-factor authentication
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowDisable(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      <ChangePassword />
    </>
  );
}

// Change the password while logged in. Other devices are logged out; this one stays logged in.
function ChangePassword() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword !== confirm) {
      setError("The two new passwords don't match");
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest("POST", "/auth/change-password", { currentPassword, newPassword });
      setSuccess(data.message);
    } catch (err) {
      setError(err.message);
    }
    // Never leave passwords in the form.
    setCurrentPassword("");
    setNewPassword("");
    setConfirm("");
    setLoading(false);
  }

  return (
    <form className="card" onSubmit={handleSubmit} autoComplete="off">
      <div className="card-header">
        <h3>Change password</h3>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="twofa-disable">
        <div className="field">
          <label htmlFor="current-password">Current password</label>
          <input
            id="current-password"
            type="password"
            autoComplete="new-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="new-password">New password</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}"
            title="At least 8 characters, with at least one letter and one number"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <span className="hint">At least 8 characters, with letters and numbers.</span>
        </div>
        <div className="field">
          <label htmlFor="confirm-password">Confirm new password</label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>
      </div>

      <button type="submit" className="btn" disabled={loading}>
        {loading ? "Saving..." : "Change password"}
      </button>
      <p className="muted small">
        Forgot your current password? Log out and use <strong>Forgot password?</strong> on the login page.
      </p>
    </form>
  );
}
