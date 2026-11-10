import Icon from "./Icon";
import Logo from "./Logo";

// Shared layout of the Login and Register pages: the form on the left, a short presentation on the right.
export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <div className="auth-form-side">
        <Logo />
        <div className="auth-form-wrap">{children}</div>
        <p className="muted small">&copy; {new Date().getFullYear()} Agentic Hospital Appointment System</p>
      </div>

      <aside className="auth-side">
        <h2>Book the right specialist in under a minute.</h2>
        <p>Our booking assistant reads your symptoms, suggests a specialty and shows the doctors who are free.</p>
        <ul className="check-list">
          <li>
            <Icon name="check" size={16} /> Real-time availability for every doctor
          </li>
          <li>
            <Icon name="check" size={16} /> Track and manage all your appointments
          </li>
          <li>
            <Icon name="check" size={16} /> Your data stays private and secure
          </li>
        </ul>
      </aside>
    </div>
  );
}
