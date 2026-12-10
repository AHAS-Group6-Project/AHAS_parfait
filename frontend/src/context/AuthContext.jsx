import { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api";

// A context lets every page read the logged-in user without passing props.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = nobody logged in
  const [loading, setLoading] = useState(true); // true until we know if a user is logged in

  // When the app first opens, ask the backend "who am I?".
  // If the login cookie is still valid, we get the user back.
  useEffect(() => {
    apiRequest("GET", "/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // Returns { twoFactorRequired: true } when the user must still type a code from their
  // authenticator app (then call verifyTwoFactor). Otherwise the user is logged in.
  async function login(email, password) {
    const data = await apiRequest("POST", "/auth/login", { email, password });
    if (data.twoFactorRequired) return { twoFactorRequired: true };
    setUser(data.user);
    return {};
  }

  // Second step of the login for users with two-factor authentication.
  // code = the 6 digits from the app, or a backup code. Returns the server's answer
  // (which says how many backup codes are left if one was used).
  async function verifyTwoFactor(code) {
    const data = await apiRequest("POST", "/auth/login/2fa", { code });
    setUser(data.user);
    return data;
  }

  // fields = { name, email, password, role, specialty }
  async function register(fields) {
    const data = await apiRequest("POST", "/auth/register", fields);
    setUser(data.user);
  }

  // Ask the server again who is logged in (e.g. after confirming the email address).
  async function refreshUser() {
    try {
      const data = await apiRequest("GET", "/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
    }
  }

  async function logout() {
    await apiRequest("POST", "/auth/logout");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, refreshUser, loading, login, verifyTwoFactor, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Any component can call useAuth() to get the user and the login/logout functions.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
