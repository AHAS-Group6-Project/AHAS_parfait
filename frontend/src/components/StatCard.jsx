export default function StatCard({ label, value, hint }) {
  return (
    <div className="card stat">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value ?? "–"}</strong>
      {hint && <span className="muted stat-hint">{hint}</span>}
    </div>
  );
}
