// Values shared by several files.

// Medical specialties a doctor can have.
export const SPECIALTIES = [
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

// Appointment times offered every day: 09:00, 09:30, ... 16:30.
export const TIME_SLOTS = [];
for (let hour = 9; hour < 17; hour++) {
  const h = String(hour).padStart(2, "0");
  TIME_SLOTS.push(`${h}:00`, `${h}:30`);
}

// An appointment's possible statuses.
export const STATUSES = ["pending", "confirmed", "completed", "cancelled"];

// Doctors that patients can see and book: approved by an admin and not disabled.
// ($ne also matches accounts created before these fields existed.)
export const BOOKABLE_DOCTOR = { approved: { $ne: false }, disabled: { $ne: true } };
