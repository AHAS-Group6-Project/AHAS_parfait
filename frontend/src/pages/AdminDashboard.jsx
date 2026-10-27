import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import Navbar from "../components/Navbar";

export default function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");

  // Load all users once, when the page opens.
  useEffect(() => {
    apiRequest("GET", "/users")
      .then((data) => setUsers(data.users))
      .catch((err) => setError(err.message));
  }, []);

  // Count how many users have each role.
  const patients = users.filter((u) => u.role === "patient").length;
  const doctors = users.filter((u) => u.role === "doctor").length;
  const admins = users.filter((u) => u.role === "admin").length;

  return (
    <>
      <Navbar />
      <main className="page">
        <h1>Admin dashboard</h1>

        {error && <p className="error">{error}</p>}

        <div className="stats">
          <div className="stat">
            <span>{users.length}</span> Total users
          </div>
          <div className="stat">
            <span>{patients}</span> Patients
          </div>
          <div className="stat">
            <span>{doctors}</span> Doctors
          </div>
          <div className="stat">
            <span>{admins}</span> Admins
          </div>
        </div>

        <h2>All users</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>{new Date(u.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </>
  );
}
