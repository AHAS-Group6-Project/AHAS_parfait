// Small helper functions used by several pages.

// "2026-11-10" -> "Tue, 10 Nov 2026"
export function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Today's date as "YYYY-MM-DD" (the format used by the API).
export function today() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

// "Dr. Amina Okafor" -> "AO"
export function initials(name) {
  return name
    .replace("Dr. ", "")
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// "Good morning" / "Good afternoon" / "Good evening"
export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

// Is this appointment still to come (not cancelled, not completed, not in the past)?
export function isUpcoming(appointment) {
  return ["pending", "confirmed"].includes(appointment.status) && appointment.date >= today();
}
