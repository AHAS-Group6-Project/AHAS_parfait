import { Link } from "react-router-dom";
import Logo from "../components/Logo";
import { useAuth } from "../context/auth-context";

const FEATURES = [
  {
    icon: "🧠",
    title: "AI triage agent",
    text: "Describe your symptoms in plain words. The agent suggests the right specialty and flags anything urgent.",
  },
  {
    icon: "📅",
    title: "Instant booking",
    text: "See available doctors, pick a time and get confirmed without a phone call. Double-bookings are blocked automatically.",
  },
  {
    icon: "🩺",
    title: "Doctor workspace",
    text: "Doctors see today's schedule, confirm or complete visits and leave notes in one place.",
  },
  {
    icon: "📊",
    title: "Admin overview",
    text: "Track bookings, staff and patients across the hospital, and onboard new doctors in seconds.",
  },
];

const STEPS = [
  ["Create your account", "Sign up as a patient in under a minute."],
  ["Tell the agent how you feel", "Get a recommended specialty and urgency level."],
  ["Book and attend", "Choose a doctor and slot. Track status from your dashboard."],
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="landing">
      <header className="landing-nav container">
        <Logo />
        <nav className="landing-links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          {user ? (
            <Link to="/dashboard" className="btn btn-primary">Go to dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Log in</Link>
              <Link to="/register" className="btn btn-primary">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <section className="hero container">
        <div className="hero-copy">
          <span className="eyebrow">Agentic hospital appointments</span>
          <h1>The right doctor, at the right time, without the waiting room.</h1>
          <p className="lead">
            MediAgent combines an AI triage assistant with real-time scheduling so patients reach the right
            specialist faster and clinicians spend less time on admin.
          </p>
          <div className="hero-actions">
            <Link to={user ? "/dashboard" : "/register"} className="btn btn-primary btn-lg">
              {user ? "Open dashboard" : "Book your first visit"}
            </Link>
            <a href="#how" className="btn btn-ghost btn-lg">See how it works</a>
          </div>
        </div>

        <div className="hero-card card" aria-hidden="true">
          <div className="chat-bubble chat-user">I&apos;ve had a pounding headache and dizziness for 3 days.</div>
          <div className="chat-bubble chat-agent">
            <strong>Suggested: Neurology</strong>
            <span>Urgency: low. Dr. Kenji Tanaka has a slot tomorrow at 10:30.</span>
          </div>
          <div className="hero-slot">
            <span>Tue · 10:30 AM</span>
            <span className="badge badge-confirmed">✓ confirmed</span>
          </div>
        </div>
      </section>

      <section id="features" className="container section">
        <h2>Everything a modern clinic needs</h2>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <article key={f.title} className="card feature">
              <span className="feature-icon" aria-hidden="true">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="how" className="container section">
        <h2>How it works</h2>
        <ol className="steps">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="card">
              <span className="step-num">{i + 1}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container section cta card">
        <h2>Ready when you are</h2>
        <p>Join as a patient today. Hospital staff accounts are created by your administrator.</p>
        <Link to={user ? "/dashboard" : "/register"} className="btn btn-primary btn-lg">
          {user ? "Open dashboard" : "Create a free account"}
        </Link>
      </section>

      <footer className="container footer">
        <span>© {new Date().getFullYear()} MediAgent</span>
        <span>Not for emergencies. If you are in danger, call your local emergency number.</span>
      </footer>
    </div>
  );
}
