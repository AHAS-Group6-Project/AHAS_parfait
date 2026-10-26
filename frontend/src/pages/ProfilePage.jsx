import { useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/auth-context";

function Alert({ m }) {
  if (!m) return null;
  return <p className={`alert ${m.ok ? "alert-success" : "alert-error"}`}>{m.text}</p>;
}

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone || "", bio: user.bio || "" });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [msg, setMsg] = useState({});

  async function saveProfile(e) {
    e.preventDefault();
    try {
      const data = await api.patch("/auth/me", profile);
      setUser(data.user);
      setMsg({ profile: { ok: true, text: "Profile updated." } });
    } catch (err) {
      setMsg({ profile: { ok: false, text: err.message } });
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    try {
      await api.patch("/auth/password", pw);
      setPw({ currentPassword: "", newPassword: "" });
      setMsg({ password: { ok: true, text: "Password changed." } });
    } catch (err) {
      setMsg({ password: { ok: false, text: err.message } });
    }
  }

  return (
    <div className="stack-lg">
      <h1>Profile &amp; security</h1>
      <div className="grid-2">
        <form className="card stack" onSubmit={saveProfile}>
          <h2>Profile</h2>
          <div className="field"><label htmlFor="p-email">Email</label><input id="p-email" value={user.email} disabled /></div>
          <div className="field"><label htmlFor="p-name">Name</label><input id="p-name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
          <div className="field"><label htmlFor="p-phone">Phone</label><input id="p-phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></div>
          {user.role === "doctor" && (
            <div className="field"><label htmlFor="p-bio">Bio</label><textarea id="p-bio" rows={3} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} /></div>
          )}
          <Alert m={msg.profile} />
          <button className="btn btn-primary">Save profile</button>
        </form>

        <form className="card stack" onSubmit={savePassword}>
          <h2>Change password</h2>
          <div className="field"><label htmlFor="pw-cur">Current password</label><input id="pw-cur" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></div>
          <div className="field"><label htmlFor="pw-new">New password</label><input id="pw-new" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></div>
          <Alert m={msg.password} />
          <button className="btn btn-primary">Update password</button>
        </form>
      </div>
    </div>
  );
}
