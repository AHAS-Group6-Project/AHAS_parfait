import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: "chat",
    title: "Booking assistant",
    text: "Describe your symptoms in your own words. The assistant suggests the right specialty and the doctors who practise it.",
  },
  {
    icon: "clock",
    title: "Real-time availability",
    text: "See every doctor's free time slots for any day and book the one that suits you. Taken slots are never offered twice.",
  },
  {
    icon: "calendar",
    title: "Appointment tracking",
    text: "Follow each appointment from request to confirmation and completion, and cancel in one click if your plans change.",
  },
  {
    icon: "shield",
    title: "Secure accounts",
    text: "Passwords are never stored in readable form, sessions are protected, and each role only sees what it is allowed to see.",
  },
];

const STEPS = [
  {
    title: "Create your account",
    text: "Sign up as a patient in under a minute. Doctors register with their specialty.",
  },
  {
    title: "Describe your symptoms",
    text: "The assistant points you to the right specialist and shows the doctors available.",
  },
  {
    title: "Pick a time and book",
    text: "Choose a date and a free slot. Your doctor confirms the appointment from their schedule.",
  },
];

const ROLES = [
  {
    title: "For patients",
    points: ["Guided booking with the assistant", "Directory of doctors by specialty", "Upcoming and past appointments"],
  },
  {
    title: "For doctors",
    points: ["Daily schedule at a glance", "Confirm, complete or cancel requests", "Add notes after each visit"],
  },
  {
    title: "For administrators",
    points: ["Overview of activity across the hospital", "Add doctors and administrators", "Manage users and appointments"],
  },
];

const SPECIALTIES = [
  "General Medicine",
  "Cardiology",
  "Dermatology",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
  "Gastroenterology",
  "ENT",
  "Psychiatry",
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <>
      <header className="site-header">
        <div className="container">
          <Logo />
          <nav className="site-nav">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#specialties">Specialties</a>
          </nav>
          <div className="header-actions">
            {user ? (
              <Link to="/dashboard" className="btn">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">
                  Log in
                </Link>
                <Link to="/register" className="btn">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="container">
          <div>
            <span className="eyebrow">Hospital appointment system</span>
            <h1>See the right doctor, without the waiting-room queue.</h1>
            <p className="hero-text">
              Describe your symptoms to our booking assistant, get matched with the right specialty, and book an
              available time slot in under a minute.
            </p>
            <div className="hero-actions">
              <Link to="/register" className="btn btn-lg">
                Create a free account
                <Icon name="arrow" size={16} />
              </Link>
              <Link to="/login" className="btn btn-lg btn-outline">
                Log in
              </Link>
            </div>
            <div className="hero-points">
              <span>
                <Icon name="check" size={16} /> Online booking, day and night
              </span>
              <span>
                <Icon name="check" size={16} /> {SPECIALTIES.length} specialties
              </span>
              <span>
                <Icon name="check" size={16} /> Free for patients
              </span>
            </div>
          </div>

          {/* A static preview of the booking assistant */}
          <div className="preview" aria-label="Preview of the booking assistant">
            <div className="preview-header">
              Booking assistant
              <span className="online">Online</span>
            </div>
            <div className="chat-messages" style={{ padding: 0 }}>
              <div className="message message-bot">Describe your symptoms or the reason for your visit.</div>
              <div className="message message-user">I have had headaches and dizziness for a week.</div>
              <div className="message message-bot">
                A Neurology specialist is the best fit. Dr. Kenji Tanaka has free times on Thursday.
              </div>
              <div className="chat-options">
                <span className="option">09:30</span>
                <span className="option selected">10:00</span>
                <span className="option">11:30</span>
              </div>
            </div>
            <div className="preview-confirm">
              <div>
                <strong>Thu, 13 Nov, 10:00</strong>
                <div className="muted small">Dr. Kenji Tanaka, Neurology</div>
              </div>
              <span className="badge badge-pending">Pending</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="container">
          <div className="section-title">
            <span className="eyebrow">Features</span>
            <h2>Everything you need to book and manage appointments</h2>
            <p>One place for patients, doctors and administrators, built around a simple booking flow.</p>
          </div>
          <div className="feature-grid">
            {FEATURES.map((feature) => (
              <div className="feature" key={feature.title}>
                <div className="feature-icon">
                  <Icon name={feature.icon} size={20} />
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-white" id="how-it-works">
        <div className="container">
          <div className="section-title">
            <span className="eyebrow">How it works</span>
            <h2>From symptoms to a confirmed appointment in three steps</h2>
          </div>
          <div className="steps">
            {STEPS.map((step, index) => (
              <div className="step" key={step.title}>
                <div className="step-number">{index + 1}</div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-title">
            <span className="eyebrow">Who it is for</span>
            <h2>A dedicated workspace for every role</h2>
          </div>
          <div className="role-grid">
            {ROLES.map((role) => (
              <div className="role-card" key={role.title}>
                <h3>{role.title}</h3>
                <ul className="check-list">
                  {role.points.map((point) => (
                    <li key={point}>
                      <Icon name="check" size={16} />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-white" id="specialties">
        <div className="container">
          <div className="section-title">
            <span className="eyebrow">Specialties</span>
            <h2>Specialists across {SPECIALTIES.length} departments</h2>
            <p>Not sure which one you need? The booking assistant will suggest it for you.</p>
          </div>
          <div className="specialty-grid">
            {SPECIALTIES.map((specialty) => (
              <div className="specialty-item" key={specialty}>
                <Icon name="activity" />
                {specialty}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="container">
          <div>
            <h2>Ready to book your next appointment?</h2>
            <p>Create your account and talk to the booking assistant today.</p>
          </div>
          <Link to="/register" className="btn btn-lg btn-white">
            Get started
          </Link>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-top">
            <div>
              <Logo />
              <p style={{ maxWidth: 380 }}>Agentic Hospital Appointment System. Online booking for patients, doctors and hospital staff.</p>
            </div>
            <div className="footer-links">
              <a href="#features">Features</a>
              <a href="#how-it-works">How it works</a>
              <Link to="/login">Log in</Link>
              <Link to="/register">Register</Link>
            </div>
          </div>
          <div className="footer-bottom">
            <span>&copy; {new Date().getFullYear()} Agentic Hospital Appointment System</span>
            <span>The assistant gives orientation only, not a diagnosis. In an emergency, call your local emergency number.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
