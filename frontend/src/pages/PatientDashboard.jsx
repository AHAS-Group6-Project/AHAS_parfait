import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";

export default function PatientDashboard() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [error, setError] = useState("");

  // Load the list of doctors once, when the page opens.
  useEffect(() => {
    apiRequest("GET", "/users/doctors")
      .then((data) => setDoctors(data.doctors))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <>
      <Navbar />
      <main className="page">
        <h1>Welcome, {user.name}</h1>

        <section className="box">
          <h2>Our doctors</h2>
          {error && <p className="error">{error}</p>}
          {doctors.length === 0 && !error && <p className="muted">No doctors yet.</p>}
          <ul>
            {doctors.map((d) => (
              <li key={d._id}>
                {d.name} ({d.email})
              </li>
            ))}
          </ul>
        </section>

        <section className="box">
          <h2>My appointments</h2>
          <p className="muted">
            Soon you will book appointments here with the help of our chatbot assistant (next stage of the project).
          </p>
        </section>
      </main>
    </>
  );
}
