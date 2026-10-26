const ICONS = { pending: "◷", confirmed: "✓", completed: "✔", cancelled: "✕" };

export default function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true">{ICONS[status]}</span> {status}
    </span>
  );
}
