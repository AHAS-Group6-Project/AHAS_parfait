import { Link } from "react-router-dom";

// The AHAS logo: a medical cross in a square, and the name. Clicking it goes home.
export default function Logo({ to = "/" }) {
  return (
    <Link to={to} className="logo">
      <span className="logo-mark">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" />
        </svg>
      </span>
      AHAS
    </Link>
  );
}
