// A small colored label: an appointment status (pending, confirmed...) or a role (patient, doctor, admin).
export default function StatusBadge({ value }) {
  return <span className={"badge badge-" + value}>{value}</span>;
}
