import { Link } from "react-router-dom";
import heroDoctor from "../assets/hero-doctor.jpg"; // Vite turns this into the image's URL
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";

// The sample conversation shown in the "chatbot in action" section.
// "options" are buttons shown under a message (the selected one is highlighted),
// "summary" is the booking summary card.
const DEMO_CHAT = [
  {
    from: "bot",
    text: "Hello, I am the CHAS booking chatbot. Describe your symptoms or the reason for your visit, and I will find the right specialist for you.",
  },
  {
    from: "user",
    text: "Hi. For about a week I have felt tightness in my chest when I climb stairs, and sometimes my heart races.",
  },
  {
    from: "bot",
    text: "Thank you for explaining. Based on what you describe, a Cardiology specialist is the best fit. Here is the cardiologist available:",
    options: [{ label: "Dr. Daniel Mensah · Cardiology", selected: true }],
  },
  { from: "user", text: "Dr. Daniel Mensah, please." },
  {
    from: "bot",
    text: "When would you like to see Dr. Mensah? These times are free on Thursday:",
    options: [
      { label: "09:00" },
      { label: "09:30", disabled: true },
      { label: "10:30", selected: true },
      { label: "11:00" },
      { label: "14:00", disabled: true },
      { label: "15:30" },
    ],
  },
  { from: "user", text: "10:30 works for me." },
  {
    from: "bot",
    text: "Please confirm your appointment:",
    summary: [
      ["Doctor", "Dr. Daniel Mensah"],
      ["Specialty", "Cardiology"],
      ["Date", "Thursday, 10:30"],
      ["Reason", "Chest tightness when climbing stairs"],
    ],
  },
  { from: "user", text: "Confirm." },
  {
    from: "bot",
    text: "Your appointment is booked. Dr. Mensah will confirm it shortly, and you can follow it in My appointments.",
  },
];

const FEATURES = [
  {
    icon: "chat",
    title: "Booking chatbot",
    text: "Describe your symptoms in your own words. The chatbot suggests the right specialty and the doctors who practise it.",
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
    title: "Chat with the chatbot",
    text: "Describe your symptoms. The chatbot points you to the right specialist and shows the doctors available.",
  },
  {
    title: "Pick a time and book",
    text: "Choose a date and a free slot. Your doctor confirms the appointment from their schedule.",
  },
];

const ROLES = [
  {
    title: "For patients",
    points: ["Book by chatting with the chatbot", "Directory of doctors by specialty", "Upcoming and past appointments"],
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
            <a href="#chatbot">Chatbot</a>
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
            <span className="eyebrow">Chatbot hospital appointment system</span>
            <h1>Book your hospital appointment in one conversation.</h1>
            <p className="hero-text">
              Chat with the CHAS booking chatbot: describe your symptoms, get matched with the right specialist, and
              book a free time slot in under a minute.
            </p>
            <div className="hero-actions">
              <Link to={user ? "/dashboard" : "/register"} className="btn btn-lg">
                Start chatting
                <Icon name="arrow" size={16} />
              </Link>
              <a href="#chatbot" className="btn btn-lg btn-outline">
                See how it works
              </a>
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

          {/* Photo of a doctor, with two small cards showing what the system does */}
          <div className="hero-visual">
            <img className="hero-photo" src={heroDoctor} alt="A doctor in a white coat with a stethoscope" />

            <div className="float-card float-top">
              <span className="feature-icon">
                <Icon name="chat" />
              </span>
              <div>
                <div className="float-label">Chatbot suggestion</div>
                <div className="float-value">Cardiology specialist</div>
              </div>
            </div>

            <div className="float-card float-bottom">
              <span className="feature-icon float-icon-success">
                <Icon name="check" />
              </span>
              <div>
                <div className="float-label">Appointment confirmed</div>
                <div className="float-value">Thu, 10:00 &middot; Cardiology</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* A sample conversation between a patient and the chatbot */}
      <section className="section demo-section" id="chatbot">
        <div className="container">
          <div className="section-title section-title-center">
            <span className="eyebrow">The chatbot in action</span>
            <h2>From symptoms to a booked appointment, in one chat</h2>
            <p>Here is how a patient books a visit with the CHAS chatbot.</p>
          </div>

          <div className="demo-chat">
            <div className="demo-chat-header">
              <div className="person">
                <span className="bot-avatar">
                  <Icon name="chat" />
                </span>
                <div>
                  <div className="person-name">CHAS Chatbot</div>
                  <div className="person-sub">Hospital appointment booking</div>
                </div>
              </div>
              <span className="online">Online</span>
            </div>

            <div className="demo-messages">
              {DEMO_CHAT.map((message, index) => (
                <div key={index}>
                  {message.from === "bot" ? (
                    <div className="demo-row">
                      <span className="bot-avatar">
                        <Icon name="chat" size={16} />
                      </span>
                      <div className="message message-bot">{message.text}</div>
                    </div>
                  ) : (
                    <div className="demo-row demo-row-user">
                      <div className="message message-user">{message.text}</div>
                    </div>
                  )}

                  {message.options && (
                    <div className="demo-extra chat-options">
                      {message.options.map((option) => (
                        <span
                          key={option.label}
                          className={
                            "option" + (option.selected ? " selected" : "") + (option.disabled ? " option-taken" : "")
                          }
                        >
                          {option.label}
                        </span>
                      ))}
                    </div>
                  )}

                  {message.summary && (
                    <div className="demo-extra demo-summary">
                      {message.summary.map(([label, value]) => (
                        <div className="summary-row" key={label}>
                          <span>{label}</span>
                          <span>{value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Looks like the real chat input, but this is only a demo */}
            <div className="demo-input">
              <input placeholder="Describe your symptoms..." disabled />
              <button className="btn" disabled>
                Send
              </button>
            </div>
          </div>

          <div className="demo-cta">
            <Link to={user ? "/dashboard" : "/register"} className="btn btn-lg">
              Try the chatbot
              <Icon name="arrow" size={16} />
            </Link>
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
            <p>Not sure which one you need? The chatbot will suggest it for you.</p>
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
            <p>Create your account and start chatting with the booking chatbot today.</p>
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
              <p style={{ maxWidth: 380 }}>Chatbot Hospital Appointment System. Book hospital appointments by chatting with our chatbot, with dashboards for doctors and hospital staff.</p>
            </div>
            <div className="footer-links">
              <a href="#features">Features</a>
              <a href="#how-it-works">How it works</a>
              <Link to="/login">Log in</Link>
              <Link to="/register">Register</Link>
            </div>
          </div>
          <div className="footer-bottom">
            <span>&copy; {new Date().getFullYear()} Chatbot Hospital Appointment System</span>
            <span>The chatbot gives orientation only, not a diagnosis. In an emergency, call your local emergency number.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
