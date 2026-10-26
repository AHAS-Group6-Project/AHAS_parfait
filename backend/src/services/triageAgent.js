// Rule-based triage agent. Maps free-text symptoms to a specialty and urgency.
// Kept behind a single function so it can later be swapped for an LLM-backed agent
// without changing the route or the frontend contract.

const RED_FLAGS = [
  "chest pain", "can't breathe", "cannot breathe", "shortness of breath", "unconscious",
  "fainted", "severe bleeding", "stroke", "slurred speech", "seizure", "suicidal", "overdose",
];

const RULES = [
  { specialty: "Cardiology", keywords: ["heart", "palpitation", "chest", "blood pressure", "hypertension"] },
  { specialty: "Dermatology", keywords: ["skin", "rash", "acne", "itch", "eczema", "mole"] },
  { specialty: "Neurology", keywords: ["headache", "migraine", "dizzy", "numb", "tingling", "memory"] },
  { specialty: "Orthopedics", keywords: ["bone", "joint", "knee", "back pain", "fracture", "sprain", "shoulder"] },
  { specialty: "Pediatrics", keywords: ["child", "baby", "infant", "toddler", "my son", "my daughter"] },
  { specialty: "Gastroenterology", keywords: ["stomach", "abdominal", "nausea", "vomit", "diarrhea", "constipation", "heartburn"] },
  { specialty: "ENT", keywords: ["ear", "throat", "sinus", "nose", "hearing", "tonsil"] },
  { specialty: "Psychiatry", keywords: ["anxiety", "depress", "stress", "panic", "insomnia", "mood"] },
];

export function triage(symptoms) {
  const text = symptoms.toLowerCase();

  const redFlag = RED_FLAGS.find((flag) => text.includes(flag));
  if (redFlag) {
    return {
      specialty: text.includes("suicid") || text.includes("overdose") ? "Psychiatry" : "Cardiology",
      urgency: "high",
      matched: [redFlag],
      advice:
        "Your symptoms may need emergency care. Call your local emergency number or go to the nearest emergency department now. Do not wait for an appointment.",
    };
  }

  let best = { specialty: "General Medicine", matched: [] };
  for (const rule of RULES) {
    const matched = rule.keywords.filter((k) => text.includes(k));
    if (matched.length > best.matched.length) best = { specialty: rule.specialty, matched };
  }

  const severe = /(severe|worst|unbearable|getting worse|for weeks|high fever)/.test(text);
  return {
    ...best,
    urgency: severe ? "medium" : "low",
    advice: severe
      ? `We recommend booking with ${best.specialty} within the next 24-48 hours.`
      : `A ${best.specialty} appointment is a good next step. Pick any available slot.`,
  };
}
