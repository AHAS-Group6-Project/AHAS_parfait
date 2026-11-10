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

  async function login(email, password) {
    const data = await apiRequest("POST", "/auth/login", { email, password });
    setUser(data.user);
  }

  // fields = { name, email, password, role, specialty }
  async function register(fields) {
    const data = await apiRequest("POST", "/auth/register", fields);
    setUser(data.user);
  }

  async function logout() {
    await apiRequest("POST", "/auth/logout");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Any component can call useAuth() to get the user and the login/logout functions.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
