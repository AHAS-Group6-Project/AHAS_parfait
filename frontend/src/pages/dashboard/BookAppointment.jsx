import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../../api";
import Icon from "../../components/Icon";
import { CHATBOT_ENABLED } from "../../config";
import { useAuth } from "../../context/AuthContext";
import { formatDate, today } from "../../utils";

// The "Book with chatbot" page. While the chatbot is under development (see config.js),
// it shows a notice instead of the chat.
export default function BookAppointment() {
  return CHATBOT_ENABLED ? <ChatbotBooking /> : <ChatbotUnderDevelopment />;
}

// Shown while the chatbot is turned off.
function ChatbotUnderDevelopment() {
  return (
    <>
      <div className="page-header">
        <div>
          <h2>Book with the chatbot</h2>
          <p>Book hospital appointments by chatting with the CHAS chatbot.</p>
        </div>
      </div>

      <div className="card coming-soon">
        <span className="feature-icon coming-soon-icon">
          <Icon name="chat" size={24} />
        </span>
        <span className="badge badge-soon">Under development</span>
        <h3>The CHAS chatbot is coming soon</h3>
        <p className="muted">
          We are still building the booking chatbot. Once it is ready, you will be able to describe your symptoms, get
          matched with the right specialist and book a time slot, all in one conversation.
        </p>
        <Link to="/dashboard/doctors" className="btn btn-outline">
          Browse our doctors in the meantime
        </Link>
      </div>
    </>
  );
}

// The booking chatbot: a guided chat that goes through these steps:
// "symptoms" -> "doctor" -> "date" -> "time" -> "confirm" -> "done"
function ChatbotBooking() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams(); // ?doctor=<id> when coming from "Find a doctor"

  const firstName = user.name.split(" ")[0];
  const welcome = `Hello ${firstName}. I am the CHAS booking chatbot.\nDescribe your symptoms or the reason for your visit, and I will suggest the right specialist.`;

  const [messages, setMessages] = useState([{ from: "bot", text: welcome }]);
  const [step, setStep] = useState("symptoms");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // What the patient has chosen so far.
  const [reason, setReason] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [doctors, setDoctors] = useState([]);
  const [doctor, setDoctor] = useState(null);
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState([]);
  const [time, setTime] = useState("");

  const bottomRef = useRef(null);

  // Add messages to the conversation. Each one is { from: "bot" | "user", text, urgent? }.
  function say(...newMessages) {
    setMessages((previous) => [...previous, ...newMessages]);
  }

  // Scroll to the newest message whenever the conversation or the step changes.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, step]);

  // Coming from the doctors page: start with that doctor already chosen.
  useEffect(() => {
    const doctorId = searchParams.get("doctor");
    if (!doctorId) return;
    apiRequest("GET", "/users/doctors").then((data) => {
      const chosen = data.doctors.find((d) => d._id === doctorId);
      if (!chosen) return;
      setDoctor(chosen);
      setSpecialty(chosen.specialty);
      setMessages([
        {
          from: "bot",
          text: `Hello ${firstName}. You chose ${chosen.name} (${chosen.specialty}).\nFirst, briefly describe the reason for your visit.`,
        },
      ]);
    });
  }, [searchParams, firstName]);

  // Step 1: the patient describes their symptoms.
  async function sendSymptoms(event) {
    event.preventDefault();
    const text = input.trim();
    if (!text) return;

    setInput("");
    setReason(text);
    say({ from: "user", text });

    // A doctor was already chosen on the doctors page: go straight to the date.
    if (doctor) {
      say({ from: "bot", text: `Thank you. When would you like to see ${doctor.name}? Choose a date below.` });
      setStep("date");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const result = await apiRequest("POST", "/assistant/triage", { message: text });
      setSpecialty(result.specialty);
      setDoctors(result.doctors);
      say({ from: "bot", text: result.reply });
      if (result.urgent) {
        say({
          from: "bot",
          urgent: true,
          text: "Some of what you describe may need urgent care. If it is an emergency, call your local emergency number or go to the nearest emergency department now.",
        });
      }
      say({
        from: "bot",
        text: result.doctors.length ? "Here are the doctors you can book. Choose one:" : "No doctor is available yet.",
      });
      setStep("doctor");
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  // Step 2: the patient picks a doctor.
  function chooseDoctor(chosen) {
    setDoctor(chosen);
    say({ from: "user", text: chosen.name }, { from: "bot", text: `When would you like to see ${chosen.name}? Choose a date below.` });
    setStep("date");
  }

  // Step 3: the patient picks a date, and we load the free times of that day.
  async function chooseDate(value) {
    setDate(value);
    if (!value) return;

    setBusy(true);
    setError("");
    try {
      const data = await apiRequest("GET", `/appointments/slots?doctor=${doctor._id}&date=${value}`);
      const free = data.slots.filter((s) => s.available);
      setSlots(data.slots);
      say({ from: "user", text: formatDate(value) });
      if (free.length === 0) {
        say({ from: "bot", text: "There are no free times on that day. Please choose another date." });
      } else {
        say({ from: "bot", text: `${free.length} times are available. Choose one:` });
        setStep("time");
      }
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  // Step 4: the patient picks a time, then we ask for confirmation.
  function chooseTime(value) {
    setTime(value);
    say(
      { from: "user", text: value },
      {
        from: "bot",
        text: `Please confirm your appointment:\n${doctor.name} (${doctor.specialty})\n${formatDate(date)} at ${value}\nReason: ${reason}`,
      }
    );
    setStep("confirm");
  }

  // Step 5: book it.
  async function confirmBooking() {
    setBusy(true);
    setError("");
    try {
      await apiRequest("POST", "/appointments", { doctorId: doctor._id, date, time, reason });
      say(
        { from: "user", text: "Confirm" },
        {
          from: "bot",
          text: `Your appointment is booked. ${doctor.name} will confirm it shortly. You can follow it in "My appointments".`,
        }
      );
      setStep("done");
    } catch (err) {
      // For example, someone else booked this time a moment ago: choose another time.
      setError(err.message);
      setStep("date");
    }
    setBusy(false);
  }

  // Start again from the beginning.
  function restart() {
    setMessages([{ from: "bot", text: welcome }]);
    setStep("symptoms");
    setReason("");
    setSpecialty("");
    setDoctors([]);
    setDoctor(null);
    setDate("");
    setSlots([]);
    setTime("");
    setError("");
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Book an appointment</h2>
          <p>The chatbot will guide you from your symptoms to a confirmed time slot.</p>
        </div>
        <button className="btn btn-outline" onClick={restart}>
          Start over
        </button>
      </div>

      <div className="grid-main">
        <div className="card chat">
          <div className="chat-header">
            <div className="person">
              <span className="feature-icon" style={{ margin: 0, width: 36, height: 36 }}>
                <Icon name="chat" />
              </span>
              <div>
                <div className="person-name">CHAS Chatbot</div>
                <div className="person-sub">Guides you step by step</div>
              </div>
            </div>
            <span className="online">Online</span>
          </div>

          <div className="chat-messages">
            {messages.map((m, index) => (
              <div
                key={index}
                className={"message " + (m.from === "user" ? "message-user" : "message-bot") + (m.urgent ? " message-urgent" : "")}
              >
                {m.text}
              </div>
            ))}

            {/* The choices for the current step appear under the last message */}
            {step === "doctor" && (
              <div className="chat-options">
                {doctors.map((d) => (
                  <button key={d._id} className="option" onClick={() => chooseDoctor(d)}>
                    {d.name} &middot; {d.specialty}
                  </button>
                ))}
              </div>
            )}

            {step === "date" && (
              <div className="chat-options">
                <input
                  type="date"
                  min={today()}
                  value={date}
                  onChange={(e) => chooseDate(e.target.value)}
                  disabled={busy}
                  style={{ width: 200 }}
                />
              </div>
            )}

            {step === "time" && (
              <div className="chat-options">
                {slots.map((s) => (
                  <button key={s.time} className="option" disabled={!s.available} onClick={() => chooseTime(s.time)}>
                    {s.time}
                  </button>
                ))}
                <button className="option" onClick={() => setStep("date")}>
                  Other date
                </button>
              </div>
            )}

            {step === "confirm" && (
              <div className="chat-options">
                <button className="option selected" disabled={busy} onClick={confirmBooking}>
                  {busy ? "Booking..." : "Confirm"}
                </button>
                <button className="option" onClick={() => setStep("time")}>
                  Change time
                </button>
              </div>
            )}

            {step === "done" && (
              <div className="chat-options">
                <Link to="/dashboard/appointments" className="option">
                  View my appointments
                </Link>
                <button className="option" onClick={restart}>
                  Book another
                </button>
              </div>
            )}

            {busy && <div className="message message-bot muted">...</div>}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="alert alert-error" style={{ margin: "0 16px 12px" }}>
              {error}
            </div>
          )}

          {/* The text box is only used for the first step */}
          <form className="chat-input" onSubmit={sendSymptoms}>
            <input
              placeholder={step === "symptoms" ? "e.g. I have had headaches and dizziness for a week" : "Use the options above"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={step !== "symptoms" || busy}
              maxLength={500}
            />
            <button className="btn" type="submit" disabled={step !== "symptoms" || busy || !input.trim()}>
              Send
            </button>
          </form>
        </div>

        <div>
          <div className="card">
            <div className="card-header">
              <h3>Your booking</h3>
            </div>
            <div className="summary-row">
              <span>Reason</span>
              <span>{reason || "-"}</span>
            </div>
            <div className="summary-row">
              <span>Specialty</span>
              <span>{specialty || "-"}</span>
            </div>
            <div className="summary-row">
              <span>Doctor</span>
              <span>{doctor ? doctor.name : "-"}</span>
            </div>
            <div className="summary-row">
              <span>Date</span>
              <span>{date ? formatDate(date) : "-"}</span>
            </div>
            <div className="summary-row" style={{ borderBottom: "none" }}>
              <span>Time</span>
              <span>{time || "-"}</span>
            </div>
          </div>

          <div className="alert alert-warning">
            <Icon name="alert" size={16} />
            <span>
              The chatbot gives orientation only, not a diagnosis. In an emergency, call your local emergency number.
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
