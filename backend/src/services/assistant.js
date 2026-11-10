// The booking assistant's "brain": reads the patient's description and suggests a specialty.
// It is rule-based (keyword matching). Because everything goes through suggestSpecialty(),
// it could later be replaced by an AI model without changing the rest of the app.

// Words that point to each specialty.
const KEYWORDS = {
  Cardiology: ["chest", "heart", "palpitation", "blood pressure", "hypertension", "arrhythmia"],
  Dermatology: ["skin", "rash", "acne", "itch", "eczema", "mole", "allergy", "hair loss"],
  Neurology: ["headache", "migraine", "dizzy", "dizziness", "numb", "seizure", "memory", "tremor"],
  Orthopedics: ["bone", "joint", "knee", "back pain", "fracture", "shoulder", "ankle", "sprain", "neck pain"],
  Pediatrics: ["child", "baby", "infant", "my son", "my daughter", "toddler", "vaccination"],
  Gastroenterology: ["stomach", "abdominal", "belly", "nausea", "vomit", "diarrhea", "constipation", "digestion"],
  ENT: ["ear", "nose", "throat", "sinus", "hearing", "tonsil", "voice"],
  Psychiatry: ["anxiety", "depress", "stress", "sleep", "panic", "mood", "insomnia"],
};

// Words that may mean an emergency.
const URGENT_WORDS = [
  "severe chest pain",
  "can't breathe",
  "cannot breathe",
  "difficulty breathing",
  "unconscious",
  "fainted",
  "heavy bleeding",
  "stroke",
  "suicide",
  "overdose",
];

export function suggestSpecialty(text) {
  const message = text.toLowerCase();

  // Count how many keywords of each specialty appear in the message.
  let bestSpecialty = "General Medicine";
  let bestScore = 0;
  for (const [specialty, words] of Object.entries(KEYWORDS)) {
    const score = words.filter((word) => message.includes(word)).length;
    if (score > bestScore) {
      bestSpecialty = specialty;
      bestScore = score;
    }
  }

  const urgent = URGENT_WORDS.some((word) => message.includes(word));

  let reply;
  if (bestScore === 0) {
    reply = "A General Medicine doctor is the best first step. They can examine you and refer you to a specialist if needed.";
  } else {
    reply = `Based on what you described, a ${bestSpecialty} specialist is the best fit.`;
  }

  return { specialty: bestSpecialty, urgent, reply };
}
