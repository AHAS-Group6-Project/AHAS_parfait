import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";

export default function DoctorDashboard() {
  const { user } = useAuth();

  return (
    <>
      <Navbar />
      <main className="page">
        <h1>Doctor dashboard</h1>

        <section className="box">
          <h2>My profile</h2>
          <p>Name: {user.name}</p>
          <p>Email: {user.email}</p>
        </section>

        <section className="box">
          <h2>My appointments</h2>
          <p className="muted">Appointments booked by patients will appear here (next stage of the project).</p>
        </section>
      </main>
    </>
  );
}
