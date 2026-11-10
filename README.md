# CHAS: Chatbot Hospital Appointment System

A chatbot hospital appointment system built with the MERN stack (MongoDB, Express, React, Node.js). Patients describe their symptoms to a booking chatbot, which suggests the right specialty and the doctors who practise it, then book a free time slot. Doctors manage their schedule, and administrators manage users and follow activity across the hospital.

## Features

| | |
|---|---|
| **Landing page** | Hero with a doctor photo, a sample conversation between a patient and the chatbot, features, how it works, roles and specialties |
| **Accounts** | Register as a patient or a doctor (with a specialty), log in, stay logged in, log out |
| **Booking chatbot** | **Under development: turned off in the dashboard for now** (switch `CHATBOT_ENABLED` in [frontend/src/config.js](frontend/src/config.js)). When on: a guided chat from symptoms → suggested specialty → doctor → date → free time slot → confirmation, which flags emergency words |
| **Patients** | Overview with the next appointment, list of appointments with cancel, directory of doctors by specialty, and the chatbot page (shows "under development" for now) |
| **Doctors** | Overview with today's schedule and requests to confirm, full schedule with Confirm / Complete (with notes) / Cancel |
| **Administrators** | Hospital overview (counts, appointments by status, recent bookings, newest users), all appointments, user management (add doctors and admins, delete accounts) |
| **Security** | See [Security](#security) below |

## Security

| Protection | How | Protects against |
|---|---|---|
| Passwords hashed | bcrypt (cost 10) in the User model | Stolen database: no readable passwords |
| Strong passwords | At least 8 characters with a letter and a number (checked in the browser and on the server) | Easy-to-guess passwords |
| Login token in an httpOnly cookie | JWT, valid 1 day, `httpOnly`, `secure` (HTTPS) on the live site, `sameSite: lax` | Token theft by scripts (XSS), cross-site requests (CSRF) |
| Login attempt limit | `express-rate-limit`: 10 login/register attempts per 15 minutes per address | Password guessing (brute force) |
| Input checks | Email format, text-only email and password at login | Bad data, NoSQL injection (sending a database command instead of an email) |
| Same error for wrong email and wrong password | Login controller | Finding out which emails have accounts |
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

### Demo accounts (password `password123`)

| Role | Email |
|---|---|
| Administrator | `admin@hospital.test` |
| Doctor | `doctor@hospital.test` (General Medicine), `daniel@hospital.test` (Cardiology), `sofia@hospital.test` (Dermatology), `kenji@hospital.test` (Neurology), `grace@hospital.test` (Pediatrics), `omar@hospital.test` (Orthopedics) |
| Patient | `patient@hospital.test`, `maria@hospital.test` |

Administrators can't register from the website. Use the demo administrator, add one from the Users page, or change an account's role to `admin` in the database (MongoDB Compass, or `docker compose exec mongo mongosh agentic_hospital`).

## Pages

| URL | Who | Page |
|---|---|---|
| `/` | everyone | Landing page |
| `/login`, `/register` | everyone | Log in, create an account |
| `/dashboard` | logged in | Overview (different for each role) |
| `/dashboard/book` | patients | Booking assistant |
| `/dashboard/appointments` | logged in | My appointments (patient), My schedule (doctor), All appointments (admin) |
| `/dashboard/doctors` | patients, admins | Doctor directory |
| `/dashboard/users` | admins | User management |

Opening a page meant for another role sends you back to your overview.

## API

All routes are under `/api`. "Logged in" means the request must carry the login cookie.

| Method | URL | Who | What it does |
|---|---|---|---|
| GET | `/` and `/api/health` | anyone | Shows that the backend is running |
| GET | `/api/specialties` | anyone | The list of specialties |
| POST | `/api/auth/register` | anyone | Create an account (`name`, `email`, `password`, `role`, and `specialty` for doctors) and log in |
| POST | `/api/auth/login` | anyone | Log in (`email`, `password`) |
| POST | `/api/auth/logout` | anyone | Log out |
| GET | `/api/auth/me` | logged in | The logged-in user |
| GET | `/api/users/doctors?specialty=` | logged in | Doctors, optionally of one specialty |
| GET | `/api/users` | admin | All users, without passwords |
| POST | `/api/users` | admin | Create a user of any role |
| DELETE | `/api/users/:id` | admin | Delete a user and their appointments |
| POST | `/api/assistant/triage` | logged in | Suggest a specialty and doctors for a description of symptoms (`message`) |
| GET | `/api/appointments` | logged in | Patients get theirs, doctors theirs, admins all |
| GET | `/api/appointments/slots?doctor=&date=` | logged in | A doctor's time slots on a date, marked available or not |
| POST | `/api/appointments` | patient | Book (`doctorId`, `date`, `time`, `reason`). Refuses past dates and taken slots |
| PATCH | `/api/appointments/:id/status` | logged in | Change the status (`status`, `notes`). Patients: cancel their own. Doctors: confirm, complete, cancel their own. Admins: cancel any |

An appointment goes from `pending` (booked) to `confirmed` (by the doctor) to `completed` (after the visit), or to `cancelled` at any point before it's completed. Time slots run every 30 minutes from 09:00 to 16:30.

## Testing

```bash
npm test
```

Runs 46 automated tests ([backend/tests/api.test.js](backend/tests/api.test.js)) with Node's built-in test runner. MongoDB must be running (`npm run db:up`). The tests use a separate database, `agentic_hospital_test`, which is deleted at the end, so your real data is never touched. They cover every endpoint: successful requests, invalid input (400), missing login (401), wrong role or someone else's appointment (403), and conflicts such as a taken slot or email (409). They also check the security measures: weak passwords, invalid emails, injection attempts and security headers.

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
  models/User.js                users + password hashing
  models/Appointment.js         appointments
  middleware/auth.js            requireAuth (logged in) and requireRole (allowed role)
  services/assistant.js         the booking assistant's specialty suggestion
  controllers/                  auth, user, appointment, assistant
  routes/                       which URL goes to which controller

frontend/src/
  App.jsx                       which page for which URL
  api.js                        calls the backend
  utils.js                      date formatting and small helpers
  context/AuthContext.jsx       the logged-in user, shared with every page
  components/                   layout, sidebar, logo, icons, badges, action buttons, route guard
  pages/                        landing, login, register, not found
  pages/dashboard/              overviews, booking assistant, appointments, doctors, users
```

Styling is plain CSS in [frontend/src/index.css](frontend/src/index.css) (no CSS framework). The color scheme is white and sky blue.

The doctor photo on the landing page ([frontend/src/assets/hero-doctor.jpg](frontend/src/assets/hero-doctor.jpg)) is a free stock photo from Unsplash ([source image](https://images.unsplash.com/photo-1612349317150-e413f6a5b16d)), used under the [Unsplash License](https://unsplash.com/license).

## Deploying

**Live site:** https://chas-phi.vercel.app (health check: https://chas-phi.vercel.app/api/health)

Everything runs as one Vercel project: the React app is served as a static site and the Express backend runs as a serverless function (`api/index.js`). The database is MongoDB Atlas, because Vercel does not host databases.

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas). Add a database user, allow network access from `0.0.0.0/0`, and copy the connection string (add the database name, e.g. `.../agentic_hospital?...`).
2. Run `vercel login`, then `vercel` in the project folder (or import the GitHub repository on vercel.com). `vercel.json` already contains the build settings.
3. In Vercel → Project → Settings → Environment Variables, add `MONGO_URI` (the Atlas string) and `JWT_SECRET` (a long random string). Redeploy with `vercel --prod`.
4. To create the demo data in Atlas, run once on your computer: `MONGO_URI="<atlas string>" npm --prefix backend run seed`.

Notes:
- `"regions": ["cpt1"]` in `vercel.json` runs the backend in Cape Town, next to the Atlas cluster (AWS `af-south-1`). Keeping the backend close to the database makes every request faster. If the database moves, change this region too.
- `.vercelignore` keeps local secrets (`backend/.env`, `.env.local`), `node_modules` and the docs from being uploaded to Vercel.
- `MONGO_URI` and `JWT_SECRET` are stored only in Vercel's project settings, never in the code.

## Documentation

- [docs/CODE-WALKTHROUGH.md](docs/CODE-WALKTHROUGH.md): every file, library and request flow explained, with self-test questions
- [docs/PROJECT-GUIDE.md](docs/PROJECT-GUIDE.md): tools, Docker, npm, Vite, managing users in the database
