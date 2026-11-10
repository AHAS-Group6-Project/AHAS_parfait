import { Link } from "react-router-dom";
import Logo from "../components/Logo";

// Shown for any address that doesn't exist.
export default function NotFoundPage() {
  return (
    <div className="center-page">
      <Logo />
      <h1>Page not found</h1>
      <p className="muted">The page you are looking for doesn't exist or has moved.</p>
      <Link to="/" className="btn">
        Back to home
      </Link>
    </div>
  );
}
