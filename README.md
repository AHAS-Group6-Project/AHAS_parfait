# CHAS: Chatbot Hospital Appointment System

A chatbot hospital appointment system built with the MERN stack (MongoDB, Express, React, Node.js). Patients describe their symptoms to a booking chatbot, which suggests the right specialty and the doctors who practise it, then book a free time slot. Doctors manage their schedule, and administrators manage users and follow activity across the hospital.

## Features

| | |
|---|---|
| **Landing page** | Hero with a doctor photo, a sample conversation between a patient and the chatbot, features, how it works, roles and specialties |
| **Accounts** | Register as a patient or a doctor (with a specialty), log in, stay logged in, log out, confirm the email address by a link, reset a forgotten password by email, change the password and turn on two-factor authentication (authenticator app) from the Security page. New doctors wait for an administrator's approval before patients can see them |
| **Booking chatbot** | **Under development: turned off in the dashboard for now** (switch `CHATBOT_ENABLED` in [frontend/src/config.js](frontend/src/config.js)). When on: a guided chat from symptoms → suggested specialty → doctor → date → free time slot → confirmation, which flags emergency words |
| **Patients** | Overview with the next appointment, list of appointments with cancel, directory of doctors by specialty, and the chatbot page (shows "under development" for now) |
| **Doctors** | Overview with today's schedule and requests to confirm, full schedule with Confirm / Complete (with notes) / Cancel |
| **Administrators** | Hospital overview (counts, appointments by status, recent bookings, newest users, doctors waiting for approval), all appointments, user management (add users, approve new doctors, change roles, disable/enable and delete accounts, reset 2FA) |
| **Security** | See [Security](#security) below |

## Security

| Protection | How | Protects against |
|---|---|---|
| Passwords hashed | bcrypt (cost 10) in the User model | Stolen database: no readable passwords |
| Strong passwords | At least 8 characters with a letter and a number (checked in the browser and on the server) | Easy-to-guess passwords |
| Login token in an httpOnly cookie | JWT, valid 1 day, `httpOnly`, `secure` (HTTPS) on the live site, `sameSite: lax` | Token theft by scripts (XSS), cross-site requests (CSRF) |
| Login attempt limit | `express-rate-limit`: 10 login/register attempts, 10 two-factor codes and 5 password reset requests per 15 minutes per address | Password and code guessing (brute force) |
| Two-factor authentication (optional, per user) | TOTP codes from an authenticator app (RFC 6238, `backend/src/services/totp.js`). After the password, the server only gives a 5-minute half-way token that `/me` and other routes refuse; the real login cookie comes after the code. Each code works once. 8 one-time backup codes (stored as SHA-256 hashes). The secret is encrypted in the database (AES-256-GCM). Turning it off needs the password and a code | A stolen or guessed password alone is not enough to log in |
| Password reset by email | A random 256-bit token in the link, stored only as a SHA-256 hash, valid 30 minutes and once. The same answer whether the email exists or not. The link's address comes from `APP_URL`, never from the request. A reset logs out every device (older tokens are refused) and sends a "password changed" email. It does not turn off 2FA | Account takeover through the reset link, finding out which emails have accounts, a thief staying logged in after the reset |
| Input checks | Email format, text-only email and password at login | Bad data, NoSQL injection (sending a database command instead of an email) |
| Same error for wrong email and wrong password | Login controller | Finding out which emails have accounts |
| Email verification | Self-registered users get a single-use link (valid 24 hours, stored as a hash). Until they click it they see a banner, and patients can't book | Fake or mistyped email addresses |
| Doctor approval | Self-registered doctors are hidden from patients, the booking chatbot and booking until an admin approves them | Anyone posing as a doctor |
| Disabling accounts | An admin can disable an account: login is refused, current sessions stop on the next request, and no reset emails are sent | Former staff or misused accounts keeping access |
| Changing the password | Needs the current password; other devices are logged out and an email warns the user | Someone at an unlocked computer taking over the account |
| Role checks on the server | `requireAuth` and `requireRole` on every protected route | Patients or doctors reaching admin data, even by calling the API directly |
| Security headers | `helmet` on the API, the same headers plus a Content Security Policy on the website (`vercel.json`) | Clickjacking, content-type tricks, loading scripts from other sites |
| No caching of API answers | `Cache-Control: no-store` | Personal data left in the browser or proxy caches |
| No autofill of login forms | HTML `autocomplete="off"` on forms and emails, `autocomplete="new-password"` on passwords; the password is cleared after a failed attempt | Credentials appearing in the form for the next person using the computer |
| Secrets outside the code | `.env` (local, not in git), Vercel environment variables (live), `.vercelignore` | Secrets published on GitHub or uploaded by mistake |

The app never stores the email or password in the browser. If a browser's own password manager already saved them, remove them in the browser's settings (Edge or Chrome: Settings → Passwords). The `autocomplete` settings stop it from filling them in and from offering to save new ones.

## How to run

You need Node.js 20+ and Docker Desktop (for MongoDB).

```bash
npm run install:all                     # install backend + frontend packages
cp backend/.env.example backend/.env    # then change JWT_SECRET to a long random string
npm run db:up                           # start MongoDB in Docker
npm run seed                            # create demo accounts and appointments
npm run dev:api                         # backend on http://localhost:5000
npm run dev:web                         # (second terminal) frontend on http://localhost:5173
```

Open http://localhost:5173.

### Emails (confirmation, password reset, notifications)

Without SMTP settings, emails are not sent: they are printed in the backend terminal, so you can copy the confirmation or reset link from there. To really send them, add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` to `backend/.env` (any SMTP service works: Gmail with an app password, Outlook, Brevo, Mailtrap for testing...). See [backend/.env.example](backend/.env.example).

### Two-factor authentication

Log in, open **Security** in the sidebar, click **Set up two-factor authentication**, scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy...) and type the code it shows. Save the backup codes. From then on, logging in asks for a code after the password. The two-factor secret is encrypted with `ENCRYPTION_KEY` (or `JWT_SECRET` if it isn't set): if that key changes, users must set 2FA up again (an admin can turn it off for them on the Users page).

### Demo accounts (password `password123`)

| Role | Email |
|---|---|
| Administrator | `admin@hospital.test` |
| Doctor | `doctor@hospital.test` (General Medicine), `daniel@hospital.test` (Cardiology), `sofia@hospital.test` (Dermatology), `kenji@hospital.test` (Neurology), `grace@hospital.test` (Pediatrics), `omar@hospital.test` (Orthopedics) |
| Patient | `patient@hospital.test`, `maria@hospital.test` |

Demo accounts are already confirmed and approved. Accounts created from the Register page must confirm their email, and doctors must be approved by an admin (Users → Waiting approval).

Administrators can't register from the website. Use the demo administrator, add one from the Users page, or change an account's role to `admin` in the database (MongoDB Compass, or `docker compose exec mongo mongosh agentic_hospital`).

## Pages

| URL | Who | Page |
|---|---|---|
| `/` | everyone | Landing page |
| `/login`, `/register` | everyone | Log in (with the 2FA code step when it's on), create an account |
| `/forgot-password`, `/reset-password?token=` | everyone | Ask for a reset link, choose a new password |
| `/verify-email?token=` | everyone | Confirm the email address (link from the welcome email) |
| `/dashboard` | logged in | Overview (different for each role) |
| `/dashboard/book` | patients | Booking assistant |
| `/dashboard/appointments` | logged in | My appointments (patient), My schedule (doctor), All appointments (admin) |
| `/dashboard/doctors` | patients, admins | Doctor directory |
| `/dashboard/users` | admins | User management: approve doctors, change roles, disable/enable, delete, turn off 2FA for a user who lost their phone |
| `/dashboard/security` | logged in | Turn two-factor authentication on or off, change the password |

Opening a page meant for another role sends you back to your overview.

## API

All routes are under `/api`. "Logged in" means the request must carry the login cookie.

| Method | URL | Who | What it does |
|---|---|---|---|
| GET | `/` and `/api/health` | anyone | Shows that the backend is running |
| GET | `/api/specialties` | anyone | The list of specialties |
| POST | `/api/auth/register` | anyone | Create an account (`name`, `email`, `password`, `role`, and `specialty` for doctors), log in, and email a confirmation link. Doctors start unapproved |
| POST | `/api/auth/login` | anyone | Log in (`email`, `password`). If 2FA is on, answers `{ twoFactorRequired: true }` instead of logging in |
| POST | `/api/auth/login/2fa` | after the password step | Finish logging in with a 2FA code or backup code (`code`) |
| POST | `/api/auth/forgot-password` | anyone | Email a password reset link (`email`). Same answer for unknown emails |
| POST | `/api/auth/reset-password` | anyone with a link | Set a new password (`token`, `password`) |
| POST | `/api/auth/change-password` | logged in | Change the password (`currentPassword`, `newPassword`); logs out other devices |
| POST | `/api/auth/verify-email` | anyone with a link | Confirm the email address (`token`) |
| POST | `/api/auth/resend-verification` | logged in | Send a new confirmation link |
| POST | `/api/auth/2fa/setup` | logged in | Start turning on 2FA: returns a QR code and the secret |
| POST | `/api/auth/2fa/enable` | logged in | Confirm with a code from the app (`code`): returns 8 backup codes |
| POST | `/api/auth/2fa/disable` | logged in | Turn off 2FA (`password`, `code`) |
| POST | `/api/auth/logout` | anyone | Log out |
| GET | `/api/auth/me` | logged in | The logged-in user |
| GET | `/api/users/doctors?specialty=` | logged in | Doctors, optionally of one specialty. Patients and doctors only get approved, active doctors; admins get all |
| GET | `/api/users` | admin | All users, without passwords |
| POST | `/api/users` | admin | Create a user of any role |
| PATCH | `/api/users/:id` | admin | Change `role` / `specialty`, approve a doctor (`approved: true`), or disable/enable (`disabled`). Not on your own account. A doctor with upcoming appointments can't change role |
| DELETE | `/api/users/:id` | admin | Delete a user and their appointments |
| DELETE | `/api/users/:id/2fa` | admin | Turn off 2FA for a user who lost their phone and backup codes |
| POST | `/api/assistant/triage` | logged in | Suggest a specialty and doctors for a description of symptoms (`message`) |
| GET | `/api/appointments` | logged in | Patients get theirs, doctors theirs, admins all |
| GET | `/api/appointments/slots?doctor=&date=` | logged in | A doctor's time slots on a date, marked available or not |
| POST | `/api/appointments` | patient | Book (`doctorId`, `date`, `time`, `reason`). Refuses past dates, taken slots, unapproved doctors, and patients who haven't confirmed their email |
| PATCH | `/api/appointments/:id/status` | logged in | Change the status (`status`, `notes`). Patients: cancel their own. Doctors: confirm, complete, cancel their own. Admins: cancel any |

An appointment goes from `pending` (booked) to `confirmed` (by the doctor) to `completed` (after the visit), or to `cancelled` at any point before it's completed. Time slots run every 30 minutes from 09:00 to 16:30.

## Testing

```bash
npm test
```

Runs 85 automated tests ([backend/tests/api.test.js](backend/tests/api.test.js)) with Node's built-in test runner. MongoDB must be running (`npm run db:up`). The tests use a separate database, `agentic_hospital_test`, which is deleted at the end, so your real data is never touched. They cover every endpoint: successful requests, invalid input (400), missing login (401), wrong role or someone else's appointment (403), and conflicts such as a taken slot or email (409). They also check the security measures: weak passwords, invalid emails, injection attempts, security headers, password reset links (single use, expiry, logging out other devices) two-factor authentication (codes, replay, backup codes, encrypted secrets), email confirmation, changing the password, doctor approval, and disabling accounts.

## Project structure

```
vercel.json                     how Vercel builds and serves the project
api/index.js                    the backend's entry point on Vercel
docker-compose.yml              MongoDB for local development

backend/src/
  server.js                     starts the server on your computer
  app.js                        creates the Express app and mounts the routes
  seed.js                       demo accounts and appointments
  config/db.js                  connects to MongoDB
  config/constants.js           specialties, time slots, statuses
  models/User.js                users + password hashing, reset token and 2FA fields
  models/Appointment.js         appointments
  middleware/auth.js            requireAuth (logged in) and requireRole (allowed role)
  services/assistant.js         the booking assistant's specialty suggestion
  services/totp.js              two-factor codes (TOTP, as in authenticator apps)
  services/security.js          random tokens, hashing, backup codes, encryption of 2FA secrets
  services/mailer.js            sends emails (or prints them when SMTP isn't set up)
  controllers/                  auth, user, appointment, assistant
  routes/                       which URL goes to which controller

frontend/src/
  App.jsx                       which page for which URL
  api.js                        calls the backend
  utils.js                      date formatting and small helpers
  context/AuthContext.jsx       the logged-in user, shared with every page
  components/                   layout, sidebar, logo, icons, badges, action buttons, route guard
  pages/                        landing, login (+ 2FA code), register, forgot/reset password, verify email, not found
  pages/dashboard/              overviews, booking assistant, appointments, doctors, users, security
```

Styling is plain CSS in [frontend/src/index.css](frontend/src/index.css) (no CSS framework). The color scheme is white and sky blue.

The doctor photo on the landing page ([frontend/src/assets/hero-doctor.jpg](frontend/src/assets/hero-doctor.jpg)) is a free stock photo from Unsplash ([source image](https://images.unsplash.com/photo-1612349317150-e413f6a5b16d)), used under the [Unsplash License](https://unsplash.com/license).

## Deploying

**Live site:** https://chas-phi.vercel.app (health check: https://chas-phi.vercel.app/api/health)

Everything runs as one Vercel project: the React app is served as a static site and the Express backend runs as a serverless function (`api/index.js`). The database is MongoDB Atlas, because Vercel does not host databases.

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas). Add a database user, allow network access from `0.0.0.0/0`, and copy the connection string (add the database name, e.g. `.../agentic_hospital?...`).
2. Run `vercel login`, then `vercel` in the project folder (or import the GitHub repository on vercel.com). `vercel.json` already contains the build settings.
3. In Vercel → Project → Settings → Environment Variables, add `MONGO_URI` (the Atlas string) and `JWT_SECRET` (a long random string). For password reset emails, also add the `SMTP_*` and `MAIL_FROM` settings (on Vercel, emails can't be read from a terminal), and `APP_URL` if the site uses a custom domain. Redeploy with `vercel --prod`.
4. To create the demo data in Atlas, run once on your computer: `MONGO_URI="<atlas string>" npm --prefix backend run seed`.

Notes:
- `"regions": ["cpt1"]` in `vercel.json` runs the backend in Cape Town, next to the Atlas cluster (AWS `af-south-1`). Keeping the backend close to the database makes every request faster. If the database moves, change this region too.
- `.vercelignore` keeps local secrets (`backend/.env`, `.env.local`), `node_modules` and the docs from being uploaded to Vercel.
- `MONGO_URI` and `JWT_SECRET` are stored only in Vercel's project settings, never in the code.

## Documentation

- [docs/CODE-WALKTHROUGH.md](docs/CODE-WALKTHROUGH.md): every file, library and request flow explained, with self-test questions
- [docs/PROJECT-GUIDE.md](docs/PROJECT-GUIDE.md): tools, Docker, npm, Vite, managing users in the database
