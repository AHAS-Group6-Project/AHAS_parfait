# Agentic Hospital Appointment System

MERN app (MongoDB, Express, React, Node) for booking hospital appointments, with a triage agent that suggests the right specialty from a patient's symptoms.

## What's included

- **Auth**: register / login / logout, JWT in an httpOnly cookie (Bearer token also accepted for API clients), bcrypt password hashing, role-based access (`patient`, `doctor`, `admin`), profile update and password change, rate-limited auth endpoints.
- **Landing page**: public marketing page with features, how-it-works and calls to action.
- **Dashboards** (one per role):
  - *Patient*: stats, triage assistant, booking form (double-booking is blocked), appointment list with cancel.
  - *Doctor*: today / week stats, filterable schedule, confirm / complete (with notes) / cancel.
  - *Admin*: hospital-wide stats, bookings-per-day chart, recent appointments, add doctors/admins, enable/disable users.

## Getting started

Requirements: Node 20+, and Docker (for MongoDB) or a MongoDB URI (e.g. Atlas).

```bash
npm run install:all          # install backend + frontend deps
cp backend/.env.example backend/.env   # then set JWT_SECRET (and MONGO_URI if not using Docker)
npm run db:up                # start MongoDB on localhost:27017
npm run seed                 # demo users
npm run dev:api              # API on http://localhost:5000
npm run dev:web              # (second terminal) web app on http://localhost:5173
```

The Vite dev server proxies `/api` to the backend, so the auth cookie works same-origin.

### Demo accounts (password `Password123`)

| Role    | Email                   |
|---------|-------------------------|
| Admin   | admin@hospital.test     |
| Doctor  | sofia@hospital.test (Dermatology), daniel@hospital.test (Cardiology), ... |
| Patient | patient@hospital.test   |

Public sign-up always creates patients; staff accounts are created by an admin.

## API

All routes are under `/api`.

| Method | Path | Access |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | public |
| GET / PATCH | `/auth/me` | signed in |
| PATCH | `/auth/password` | signed in |
| GET | `/doctors?specialty=` | signed in |
| GET | `/appointments?status=&upcoming=true` | scoped to the caller's role |
| POST | `/appointments` | patient |
| PATCH | `/appointments/:id/status` | patient (cancel), doctor (own), admin |
| GET | `/dashboard/stats` | role-specific payload |
| POST | `/agent/triage` | signed in |
| GET / POST | `/users` | admin |
| PATCH | `/users/:id/active` | admin |

## Project layout

```
backend/   Express API (src/models, controllers, routes, middleware, services/triageAgent.js)
frontend/  React + Vite (src/pages, pages/dashboard, context/AuthProvider, api/client)
docker-compose.yml  MongoDB for local development
```

The triage agent (`backend/src/services/triageAgent.js`) is currently rule-based. It sits behind a single `triage(symptoms)` function, so it can be replaced with an LLM-backed agent without changing the API or the UI.
