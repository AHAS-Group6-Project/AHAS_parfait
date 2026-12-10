import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api";
import { CHATBOT_ENABLED } from "../../config";
import { useAuth } from "../../context/AuthContext";
import { initials } from "../../utils";

// Directory of doctors, with a search box and a specialty filter.
export default function Doctors() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState(null);
  const [specialties, setSpecialties] = useState([]);
  const [search, setSearch] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([apiRequest("GET", "/users/doctors"), apiRequest("GET", "/specialties")])
      .then(([doctorData, specialtyData]) => {
        setDoctors(doctorData.doctors);
        setSpecialties(specialtyData.specialties);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!doctors) return <p className="loading">Loading...</p>;

  const shown = doctors.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) && (specialty === "" || d.specialty === specialty)
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{user.role === "admin" ? "Doctors" : "Find a doctor"}</h2>
          <p>{doctors.length} doctors across our specialties.</p>
        </div>
        <div className="toolbar">
          <input placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
            <option value="">All specialties</option>
            {specialties.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="card empty">
          <strong>No doctor found</strong>
          Try another name or specialty.
        </div>
      ) : (
        <div className="doctor-grid">
          {shown.map((d) => (
            <div className="doctor-card" key={d._id}>
              <div className="person">
                <div className="avatar avatar-lg">{initials(d.name)}</div>
                <div>
                  <div className="person-name">{d.name}</div>
                  <div className="person-sub">{d.specialty || "General practice"}</div>
                  <div className="person-sub">{d.email}</div>
                </div>
              </div>
              {/* Only admins see these doctors: patients never get them from the server */}
              {d.approved === false && <span className="badge badge-pending">Awaiting approval</span>}
              {d.disabled && <span className="badge badge-cancelled">Disabled</span>}
              {/* Patients can book directly: the chatbot opens with this doctor already chosen */}
              {user.role === "patient" &&
                (CHATBOT_ENABLED ? (
                  <Link to={`/dashboard/book?doctor=${d._id}`} className="btn btn-outline btn-block">
                    Book appointment
                  </Link>
                ) : (
                  <button className="btn btn-outline btn-block" disabled>
                    Online booking coming soon
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
