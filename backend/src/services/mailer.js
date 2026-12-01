// Sends emails (used for password reset).
//
// - With SMTP settings in .env (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM),
//   emails are really sent, e.g. through Gmail, Outlook, Brevo or Mailtrap.
// - Without them (local development), the email is printed in the backend terminal instead,
//   so you can still copy the reset link.
// - During the automated tests, emails are kept in `sentEmails` so the tests can read them.
import nodemailer from "nodemailer";

export const sentEmails = [];

let transporter;
function getTransporter() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // port 465 uses TLS from the start, 587 upgrades with STARTTLS
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

export async function sendEmail({ to, subject, text }) {
  if (process.env.NODE_ENV === "test") {
    sentEmails.push({ to, subject, text });
    return;
  }
  if (!process.env.SMTP_HOST) {
    console.log(`\n----- Email (SMTP not configured, not sent) -----\nTo: ${to}\nSubject: ${subject}\n\n${text}\n-------------------------------------------------\n`);
    return;
  }
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
}

// The address of the website, used to build links in emails.
// It comes from the settings, never from the request: otherwise an attacker could send a reset
// request with a fake "Host" header and make the email link point to their own site.
export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:5173";
}
