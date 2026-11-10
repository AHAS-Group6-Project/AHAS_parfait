# Project Guide: Agentic Hospital Appointment System

This guide explains everything in the project, from the browser to the database: the tools we use and why we chose them, how each file works, how the frontend and backend talk to each other, how Docker runs the database, and how to add and view users.

**Current stage:** authentication and role dashboards. A user can register, log in and log out, and each role (patient, doctor, admin) has its own dashboard. Appointments and the chatbot will be built on top of this.

> **Version note.** This guide was written for the authentication stage. The tools, Docker, npm, Vite, security and database sections are still accurate. The system has since gained appointments, a booking assistant, a landing page and new dashboards at `/dashboard/...` (the old `/patient`, `/doctor` and `/admin` pages were replaced). See the [README](../README.md) for the current pages and API, and [Part 11 of the code walkthrough](CODE-WALKTHROUGH.md#part-11-the-full-system-appointments-assistant-dashboards) for the new code.

---

## Contents

1. [What we built and what we removed](#1-what-we-built-and-what-we-removed)
2. [The tools we use and why](#2-the-tools-we-use-and-why)
3. [The big picture](#3-the-big-picture)
4. [Folder structure](#4-folder-structure)
5. [npm and package.json](#5-npm-and-packagejson)
6. [Docker and the database](#6-docker-and-the-database)
7. [Environment variables (.env)](#7-environment-variables-env)
8. [Backend, file by file](#8-backend-file-by-file)
9. [Frontend, file by file](#9-frontend-file-by-file)
10. [How the frontend and backend communicate](#10-how-the-frontend-and-backend-communicate)
11. [Security choices](#11-security-choices)
12. [Managing users in the database with Docker](#12-managing-users-in-the-database-with-docker)
13. [Running the project locally, start to finish](#13-running-the-project-locally-start-to-finish)
14. [Deploying to Vercel](#14-deploying-to-vercel)
15. [Troubleshooting](#15-troubleshooting)
16. [Questions you might be asked](#16-questions-you-might-be-asked)

---

## 1. What we built and what we removed

Our task for this stage was the **authentication system**. We built the smallest version that works completely (an MVP, "minimum viable product"):

| Feature | Where |
|---|---|
| Register as a patient or a doctor | `RegisterPage.jsx` → `POST /api/auth/register` |
| Log in | `LoginPage.jsx` → `POST /api/auth/login` |
| Stay logged in after refreshing the page | `AuthContext.jsx` → `GET /api/auth/me` |
| Pages only logged-in users can see | `ProtectedRoute.jsx` |
| One dashboard per role (`/patient`, `/doctor`, `/admin`) | `PatientDashboard.jsx`, `DoctorDashboard.jsx`, `AdminDashboard.jsx` |
| Admin sees all users | `AdminDashboard.jsx` → `GET /api/users` (admins only) |
| Patients see the list of doctors | `PatientDashboard.jsx` → `GET /api/users/doctors` |
| Log out | `Navbar.jsx` → `POST /api/auth/logout` |
| Demo accounts (admin, doctor, patient) | `backend/src/seed.js` |

An earlier version of the project had much more: a landing (marketing) page, appointment booking, a triage assistant, a separate dashboard for each role, admin user management, a profile page, an icon library and extra security packages. We **removed all of it** so that:

- every line of code is something we can explain,
- the auth system can be tested and understood on its own,
- the next features (appointments, chatbot) can be added on a clean base.

The removed code is still saved in git (in the stash `backup before auth-only MVP simplification` and in earlier commits), so nothing is lost.

After the auth system was working, we added back **one simple dashboard per role**, built on the same small pieces (`ProtectedRoute`, `apiRequest`, `useAuth`). This also shows **role-based access**: who is logged in decides which page they see and which data the server gives them (see [section 9](#the-dashboards-and-how-to-access-the-admin-dashboard)).

---

## 2. The tools we use and why

The project uses the **MERN stack**: **M**ongoDB, **E**xpress, **R**eact, **N**ode.js. All four use JavaScript, so we only need one language for the whole system.

| Tool | What it is | Why we chose it |
|---|---|---|
| **Node.js** | Runs JavaScript outside the browser | Lets us write the server in the same language as the frontend. |
| **npm** | Node's package manager | Downloads libraries and runs our scripts (`npm run dev:api`, ...). Comes with Node. |
| **Express** | A small web framework for Node | Makes it easy to define URLs (routes) and what happens when someone calls them. It's the most widely used Node framework, with lots of documentation. |
| **MongoDB** | A database that stores JSON-like documents | A user is naturally a document (`{ name, email, password, role }`). No tables or SQL needed, and it fits JavaScript well. |
| **Mongoose** | A library to use MongoDB from Node | Lets us define the shape of a user (a *schema*), validate it, and run code before saving (to hash passwords). |
| **React** | A library for building user interfaces | The page is split into reusable components, and the screen updates automatically when data (state) changes. |
| **React Router** | Page navigation for React | Shows a different page for each URL (`/login`, `/register`, `/patient`, `/doctor`, `/admin`) without reloading the browser. |
| **Vite** | The frontend development tool | Starts instantly, reloads the page when we save a file, forwards `/api` calls to the backend (proxy), and builds the final optimized files. |
| **Docker** | Runs software in isolated containers | Runs MongoDB with one command, without installing it on Windows. Everyone in the team gets exactly the same database version. |
| **bcryptjs** | Password hashing library | Turns passwords into a one-way hash, so we never store real passwords. |
| **jsonwebtoken (JWT)** | Creates and checks signed tokens | Proves who the user is on every request after login. |
| **cookie-parser** | Express middleware | Lets the server read the login cookie the browser sends. |
| **Vercel** | Hosting platform | Hosts the frontend and backend together for free. |
| **MongoDB Atlas** | MongoDB in the cloud | The database for the hosted version (Vercel doesn't host databases). |

---

## 3. The big picture

When working on your computer, three programs run at the same time:

```
 ┌────────────────────┐        ┌──────────────────────┐        ┌───────────────────────┐        ┌──────────────────┐
 │      Browser       │  HTTP  │  Vite dev server     │  HTTP  │  Express backend      │  TCP   │  MongoDB         │
 │  (React app runs   │ ─────► │  localhost:5173      │ ─────► │  localhost:5000       │ ─────► │  (in Docker)     │
 │   here)            │ ◄───── │  serves the React    │ ◄───── │  /api/auth/...        │ ◄───── │  localhost:27017 │
 └────────────────────┘        │  files + forwards    │        │  checks passwords,    │        │  stores users    │
                               │  /api to port 5000   │        │  creates tokens       │        └──────────────────┘
                               └──────────────────────┘        └───────────────────────┘
       FRONTEND                        npm run dev:web                npm run dev:api                npm run db:up
```

- The **frontend** (React) is what the user sees. It never talks to the database directly.
- The **backend** (Express) is the only part allowed to read and write the database. It decides who is allowed to do what.
- The **database** (MongoDB) stores the users.

Why separate them? The browser can't be trusted: anyone can open the developer tools and change the JavaScript. All checks that matter (is the password correct? is this token valid?) must happen on the server.

---

## 4. Folder structure

```
Agentic-Hospital-Appointment-System/
│
├── package.json            shortcut scripts for the whole project (npm run dev:api, ...)
├── docker-compose.yml      tells Docker how to run MongoDB
├── vercel.json             tells Vercel how to build and host the project
├── api/
│   └── index.js            entry point of the backend on Vercel
│
├── backend/
│   ├── package.json        backend libraries and scripts
│   ├── .env                secret settings (NOT committed to git)
│   ├── .env.example        template for .env
│   └── src/
│       ├── server.js       starts the backend on your computer
│       ├── app.js          creates the Express app
│       ├── seed.js         creates demo users
│       ├── config/db.js    connects to MongoDB
│       ├── models/User.js  what a user looks like + password hashing
│       ├── routes/auth.routes.js          /api/auth URLs → functions
│       ├── routes/user.routes.js          /api/users URLs → functions
│       ├── controllers/auth.controller.js register, login, logout, me
│       ├── controllers/user.controller.js list users (admin), list doctors
│       └── middleware/auth.js             requireAuth (checks the token), requireRole (checks the role)
│
├── frontend/
│   ├── package.json        frontend libraries and scripts
│   ├── vite.config.js      Vite settings (the /api proxy)
│   ├── index.html          the single HTML page React lives in
│   └── src/
│       ├── main.jsx        starts React
│       ├── App.jsx         URL → page
│       ├── api.js          sends requests to the backend
│       ├── index.css       styles
│       ├── context/AuthContext.jsx      remembers the logged-in user
│       ├── components/ProtectedRoute.jsx  blocks guests and wrong roles
│       ├── components/Navbar.jsx          top bar with name + Log out
│       └── pages/
│           ├── LoginPage.jsx, RegisterPage.jsx
│           ├── DashboardPage.jsx          sends each user to their role's dashboard
│           └── AdminDashboard.jsx, DoctorDashboard.jsx, PatientDashboard.jsx
│
└── docs/PROJECT-GUIDE.md   this guide
```

The backend follows a common pattern: **routes → middleware → controllers → models**.

- **Routes** say *which URL* runs which function.
- **Middleware** runs *before* the controller (e.g. "is the user logged in?").
- **Controllers** contain *what happens* (check input, talk to the database, send an answer).
- **Models** describe *the data* in the database.

---

## 5. npm and package.json

### What npm does

**npm** (Node Package Manager) does two jobs:

1. **Installs libraries.** `npm install` reads `package.json` and downloads every library listed under `dependencies` into a folder called `node_modules`.
2. **Runs scripts.** `npm run <name>` runs a command listed under `scripts`.

### Why there are three package.json files

| File | Purpose |
|---|---|
| `package.json` (root) | Only shortcut scripts, so you can run everything from the main folder. |
| `backend/package.json` | Backend libraries: express, mongoose, bcryptjs, jsonwebtoken, cookie-parser. |
| `frontend/package.json` | Frontend libraries: react, react-dom, react-router-dom, and dev tools (vite, eslint). |

The backend and frontend are separate programs, so they have separate libraries.

### The root scripts

```json
"install:all": "npm --prefix backend install && npm --prefix frontend install",
"db:up":       "docker compose up -d mongo",
"seed":        "npm --prefix backend run seed",
"dev:api":     "npm --prefix backend run dev",
"dev:web":     "npm --prefix frontend run dev"
```

`--prefix backend` means "run this npm command inside the backend folder".

### The backend scripts

```json
"dev":   "node --watch --env-file-if-exists=.env src/server.js",
"start": "node --env-file-if-exists=.env src/server.js",
"seed":  "node --env-file-if-exists=.env src/seed.js"
```

- `--watch` restarts the server automatically when you save a file.
- `--env-file-if-exists=.env` loads the settings in `.env` into `process.env`. This is built into Node, so we don't need the `dotenv` library. (We use Node 20.20; very old versions of Node 20 don't have this flag.)

### Other files

- **`package-lock.json`** records the exact version of every library installed, so everyone gets the same versions. Commit it, never edit it by hand.
- **`node_modules/`** is the downloaded libraries. It's large and can always be recreated with `npm install`, so it's in `.gitignore` and not committed.
- **`"type": "module"`** in package.json lets us use modern `import ... from ...` syntax instead of `require(...)`.

---

## 6. Docker and the database

### What Docker is

**Docker** runs programs inside **containers**: small isolated boxes that contain the program and everything it needs. An **image** is the template (here, the official `mongo:7` image) and a **container** is a running copy of it.

### Why we use Docker for MongoDB

- **No installation**: we don't have to install MongoDB on Windows, configure it as a service, etc.
- **Same for everyone**: every team member runs exactly MongoDB 7.
- **Easy to start, stop and reset** with one command.
- **Clean**: removing the container removes MongoDB completely.

We only put the **database** in Docker. The backend and frontend run directly with Node, because that's simpler while developing: changes reload instantly and errors appear right in the terminal.

### docker-compose.yml, line by line

```yaml
services:
  mongo:                         # name of the service (used in "docker compose ... mongo")
    image: mongo:7               # use the official MongoDB version 7 image
    restart: unless-stopped      # restart automatically (e.g. after a reboot) unless we stopped it
    ports:
      - "27017:27017"            # computer port 27017 → container port 27017
    volumes:
      - mongo-data:/data/db      # keep the database files in a named volume

volumes:
  mongo-data:                    # the volume itself, managed by Docker
```

- **ports**: MongoDB listens on port 27017 *inside* the container. This line makes it reachable on `localhost:27017` from our computer, which is why `MONGO_URI` is `mongodb://127.0.0.1:27017/agentic_hospital`.
- **volumes**: containers are temporary. Without a volume, all users would be lost when the container is removed. The volume `mongo-data` keeps the data safe between restarts.

### Docker commands we use

| Command | What it does |
|---|---|
| `npm run db:up` (= `docker compose up -d mongo`) | Download the image (first time only) and start MongoDB. `-d` = in the background. |
| `docker compose ps` | Show whether the container is running. |
| `docker compose stop` | Stop MongoDB. Data is kept. |
| `docker compose start` | Start it again. |
| `docker compose logs mongo` | Show MongoDB's log output. |
| `docker compose exec mongo mongosh agentic_hospital` | Open the MongoDB shell inside the container (see [section 12](#12-managing-users-in-the-database-with-docker)). |
| `docker compose down` | Remove the container. Data is kept in the volume. |
| `docker compose down -v` | Remove the container **and delete all data**. Use it to start fresh. |

---

## 7. Environment variables (.env)

Settings that change between computers, or that are secret, go in `backend/.env` instead of in the code:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/agentic_hospital
JWT_SECRET=change-me-to-a-long-random-string
```

| Variable | Meaning |
|---|---|
| `PORT` | The port the backend listens on. |
| `MONGO_URI` | Where the database is. Locally it's Docker; on Vercel it's the Atlas address. `agentic_hospital` is the database name. |
| `JWT_SECRET` | The secret key used to sign login tokens. Anyone who knows it could create fake tokens, so it must be long, random and never shared. |

`.env` is listed in `backend/.gitignore`, so it's **never committed to git**. `.env.example` is the template that is committed, without real secrets. In the code we read these values with `process.env.MONGO_URI`, `process.env.JWT_SECRET`, etc.

---

## 8. Backend, file by file

### `backend/src/server.js`: start the server on your computer

```js
await connectDB();
app.listen(PORT, ...);
```

It connects to the database first, then starts listening for requests on port 5000. If the database isn't reachable, it fails immediately with a clear error.

### `backend/src/app.js`: create the Express app

```js
app.use(express.json());     // read JSON request bodies into req.body
app.use(cookieParser());     // read cookies into req.cookies
app.use(async (req, res, next) => { await connectDB(); next(); });
app.use("/api/auth", authRoutes);
```

`app.use(...)` adds **middleware**: functions that every request passes through, in order. The app is in its own file (separate from `server.js`) so that it can be reused by Vercel in `api/index.js`.

### `backend/src/config/db.js`: connect to MongoDB

It calls `mongoose.connect(process.env.MONGO_URI)`. If it's already connected (`readyState === 1`), it does nothing. That's why `app.js` can safely call it on every request, which Vercel needs (see [section 14](#14-deploying-to-vercel)).

### `backend/src/models/User.js`: the user model

```js
name:     { type: String, required: true },
email:    { type: String, required: true, unique: true, lowercase: true },
password: { type: String, required: true },
role:     { type: String, enum: ["patient", "doctor", "admin"], default: "patient" },
```

- `unique: true`: MongoDB refuses two users with the same email.
- `lowercase: true`: `John@Mail.com` is saved as `john@mail.com`, so login isn't case-sensitive.
- `enum`: the role can only be one of these three values.
- `{ timestamps: true }` adds `createdAt` and `updatedAt` automatically.

Two more parts:

- **`pre("save")` hook**: runs automatically before a user is saved and replaces the password with a bcrypt hash. `isModified("password")` makes sure we don't hash an already-hashed password again.
- **`comparePassword()`**: used at login to check a typed password against the stored hash.

### `backend/src/routes/auth.routes.js`: URLs

```js
router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", requireAuth, me);
```

These are mounted under `/api/auth`, so the full URLs are `/api/auth/register`, etc. On `/me`, `requireAuth` runs first; `me` only runs if the user is logged in.

### `backend/src/routes/user.routes.js`: user lists

```js
router.get("/", requireAuth, requireRole("admin"), listUsers);
router.get("/doctors", requireAuth, listDoctors);
```

Mounted under `/api/users`. Middleware runs left to right: first "is someone logged in?", then "is that person an admin?", and only then the controller.

### `backend/src/controllers/user.controller.js`

- **`listUsers`** (admins only): every user, newest first. `.select("-password")` leaves the password hash out.
- **`listDoctors`** (any logged-in user): only users with the role `doctor`, and only their name and email.

### `backend/src/controllers/auth.controller.js`: what each URL does

- **`register`**: checks all fields are there, the password has at least 6 characters, the role is `patient` or `doctor` (admins can't sign themselves up), and the email isn't taken. Then creates the user, sets the login cookie and answers `201 Created`.
- **`login`**: finds the user by email, checks the password with `comparePassword`, sets the cookie and answers with the user. The error is the same for "unknown email" and "wrong password", so nobody can find out which emails exist.
- **`logout`**: deletes the cookie.
- **`me`**: returns the logged-in user (found by `requireAuth`).

Two helpers:

- **`sendToken`** creates the JWT (`jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" })`) and stores it in a cookie.
- **`publicUser`** picks only `id`, `name`, `email`, `role`, so the password hash is **never** sent to the browser.

Each controller is wrapped in `try/catch`, so an unexpected error answers `500 Server error` instead of crashing.

### `backend/src/middleware/auth.js`: `requireAuth`

The guard for protected routes, in four steps:

1. Read the token from the `token` cookie. None? → `401 Not logged in`.
2. `jwt.verify` checks the token was signed with our secret and hasn't expired. Invalid? → `401`.
3. Load the user from the database by the id inside the token.
4. Put the user on `req.user` and call `next()` to continue to the controller.

### `backend/src/middleware/auth.js`: `requireRole`

`requireRole("admin")` creates a small middleware that checks `req.user.role`. If the role isn't in the allowed list, it answers **`403 Forbidden`** ("You are not allowed to do this"). It always comes **after** `requireAuth`, because it needs `req.user`.

- **401** = "we don't know who you are" (not logged in).
- **403** = "we know who you are, but you're not allowed".

Any future protected route (e.g. booking an appointment) just adds `requireAuth` in the same way.

### `backend/src/seed.js`: demo users

Creates `admin@hospital.test`, `doctor@hospital.test` and `patient@hospital.test` with the password `password123`. It uses `User.create`, so passwords are hashed by the model like any other user. Users that already exist are skipped, so it's safe to run more than once.

### `api/index.js`: the backend on Vercel

Imports the Express app from `app.js` and exports it. Vercel runs it as a serverless function.

---

## 9. Frontend, file by file

### Vite

**Vite** is the tool that runs and builds the frontend.

- **Dev server** (`npm run dev:web`): serves the app on `http://localhost:5173` and updates the page instantly when we save a file (Hot Module Replacement).
- **JSX**: browsers don't understand JSX (the HTML-like syntax in `.jsx` files). Vite converts it to normal JavaScript.
- **Proxy**: in `vite.config.js`, `'/api': 'http://localhost:5000'` forwards every request starting with `/api` to the backend. To the browser, the frontend and backend have the **same address**, so the login cookie works without extra setup (no CORS).
- **Build** (`npm run build`): produces optimized static files in `frontend/dist`, which Vercel serves.

### `index.html` and `main.jsx`

`index.html` is the only HTML page. It contains an empty `<div id="root">`. `main.jsx` tells React to draw the `<App />` component inside it. This is called a **single-page application**: the browser loads one page, and React swaps what's shown.

### `App.jsx`: which page for which URL

| URL | Page |
|---|---|
| `/login` | `LoginPage` |
| `/register` | `RegisterPage` |
| `/dashboard` | `DashboardPage`: redirects to `/patient`, `/doctor` or `/admin` depending on the role |
| `/patient` | `PatientDashboard`, wrapped in `<ProtectedRoute role="patient">` |
| `/doctor` | `DoctorDashboard`, wrapped in `<ProtectedRoute role="doctor">` |
| `/admin` | `AdminDashboard`, wrapped in `<ProtectedRoute role="admin">` |
| anything else | redirect to `/dashboard` (which sends guests to `/login`) |

Everything is wrapped in `<AuthProvider>`, so every page can know who is logged in.

### `api.js`: talking to the backend

One function, `apiRequest(method, path, body)`, used for every call. It:

1. calls `fetch("/api" + path, ...)` with the data as JSON,
2. reads the JSON answer,
3. if the status is an error (e.g. 401), **throws** the server's message so the page can show it.

### `context/AuthContext.jsx`: who is logged in

A React **context** shares data with every component without passing it through props. It holds:

- `user`: the logged-in user, or `null`.
- `loading`: `true` while we're still asking the server whether someone is logged in.
- `login`, `register`, `logout`: call the backend, then update `user`.

When the app first opens, a `useEffect` calls `GET /api/auth/me`. If the cookie is still valid, we get the user back. **This is why you stay logged in after refreshing the page.**

Any component calls `useAuth()` to get these values.

### `components/ProtectedRoute.jsx`: blocking guests and wrong roles

- Still loading → show "Loading...".
- No user → redirect to `/login`.
- A `role` was given and the user has a different role → redirect to `/dashboard` (their own dashboard).
- Otherwise → show the page.

This only controls what is *shown*. The real protection is on the backend (`requireAuth` and `requireRole`): even if someone bypasses the frontend, the server won't give them data.

### `components/Navbar.jsx`

The top bar on every dashboard: the app name, the user's name and role, and the **Log out** button. Written once and reused by all three dashboards.

### The pages

- **`LoginPage.jsx`**: keeps the email, password and error in **state** (`useState`). Each `<input>` is *controlled*: its value comes from state, and `onChange` updates the state. On submit, `event.preventDefault()` stops the browser from reloading, then we call `login()`. Success → go to `/dashboard`. Failure → show the server's message (e.g. "Invalid email or password").
- **`RegisterPage.jsx`**: same idea, with name, email, password and a role dropdown (patient/doctor).
- **`DashboardPage.jsx`**: doesn't show anything itself. It redirects to `"/" + user.role`, so a patient goes to `/patient`, a doctor to `/doctor`, an admin to `/admin`.

Both login and register redirect to the dashboard if you're already logged in.

### The dashboards and how to access the admin dashboard

| Page | URL | Who | What it shows |
|---|---|---|---|
| `PatientDashboard.jsx` | `/patient` | patients | A welcome, the list of doctors (from `GET /api/users/doctors`), and a placeholder for appointments booked through the chatbot (next stage). |
| `DoctorDashboard.jsx` | `/doctor` | doctors | Their profile, and a placeholder for the appointments patients will book (next stage). |
| `AdminDashboard.jsx` | `/admin` | admins | Counts of users per role and a table of all users (from `GET /api/users`). |

The patient and admin dashboards load their data with a `useEffect` that runs once when the page opens, calls `apiRequest`, and saves the answer in state.

**How to open the admin dashboard.** Nobody can register as an admin (otherwise anyone could make themselves admin). To get admin access:

1. **Demo admin:** run `npm run seed`, then log in with `admin@hospital.test` / `password123`. You land on `/admin`.
2. **Promote your own account:** register normally, then in the MongoDB shell (see [section 12](#12-managing-users-in-the-database-with-docker)):
   ```js
   db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
   ```
   Refresh the app. `/dashboard` now sends you to `/admin`.

What happens if a patient types `/admin` in the address bar? `ProtectedRoute` sees the wrong role and sends them back to `/patient`. And if they call `GET /api/users` directly (e.g. with curl), the backend answers `403`. The admin data is protected on both sides.

---

## 10. How the frontend and backend communicate

The frontend and backend talk using **HTTP requests** with **JSON** data. The frontend sends a request (method + URL + body), and the backend answers with a **status code** and a JSON body.

### Status codes we use

| Code | Meaning | Example |
|---|---|---|
| 200 | OK | Login succeeded |
| 201 | Created | Account created |
| 400 | Bad request | Missing field, password too short |
| 401 | Not authenticated | Wrong password, not logged in, expired token |
| 403 | Forbidden | Logged in, but a patient asks for the admin-only user list |
| 409 | Conflict | Email already registered |
| 500 | Server error | Something unexpected broke |

### Journey 1: logging in

```
Browser (LoginPage)          Vite :5173           Express :5000                         MongoDB
      │                          │                      │                                  │
 1.   │ POST /api/auth/login ───►│                      │                                  │
      │ {email, password}        │ 2. forwards ────────►│                                  │
      │                          │                      │ 3. express.json() reads body     │
      │                          │                      │ 4. login(): findOne({email}) ───►│
      │                          │                      │◄──────────────── user + hash ────│
      │                          │                      │ 5. bcrypt.compare(password, hash)│
      │                          │                      │ 6. jwt.sign({id}) → token        │
      │                          │◄─ 200 {user} ────────│    Set-Cookie: token=...         │
 7.   │◄── 200 {user} + cookie ──│                      │                                  │
 8. setUser(user), go to /dashboard
```

1. The user submits the form. `login()` in `AuthContext.jsx` calls `apiRequest("POST", "/auth/login", { email, password })`.
2. The browser sends it to `localhost:5173/api/auth/login`; Vite forwards it to `localhost:5000`.
3. Express reads the JSON body into `req.body`.
4. The `login` controller looks up the user by email.
5. bcrypt checks the password against the stored hash.
6. A JWT is created and sent back in a `Set-Cookie` header.
7. The browser stores the cookie automatically.
8. React saves the user in state and navigates to `/dashboard`.

What the actual request and response look like:

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{"email":"patient@hospital.test","password":"password123"}
```

```http
HTTP/1.1 200 OK
Set-Cookie: token=eyJhbGciOiJIUzI1NiIs...; Max-Age=604800; Path=/; Expires=...; HttpOnly; SameSite=Lax
Content-Type: application/json

{"user":{"id":"6adf...","name":"Test Patient","email":"patient@hospital.test","role":"patient"}}
```

### Journey 2: registering

The same as login, except the controller validates the fields, checks the email is free, and calls `User.create(...)`. The `pre("save")` hook hashes the password before MongoDB stores it. The user is then logged in immediately (cookie set, `201 Created`).

### Journey 3: refreshing the page (staying logged in)

1. The page reloads, so React starts empty (`user = null`, `loading = true`).
2. `AuthContext` calls `GET /api/auth/me`. **The browser automatically attaches the cookie.**
3. `requireAuth` verifies the token and loads the user.
4. `me` answers with the user; React sets `user` and `loading = false`.
5. `ProtectedRoute` now shows the dashboard. If step 3 failed (no cookie / expired), the answer is 401 and the user is sent to `/login`.

### Journey 4: logging out

`POST /api/auth/logout` → the server answers with a header that deletes the cookie → React sets `user = null` → navigate to `/login`. From now on, `/me` answers 401.

### What a JWT is

A JWT (JSON Web Token) has three parts separated by dots: `header.payload.signature`.

- The **payload** contains `{ id: "<user id>", iat: <issued at>, exp: <expires> }`. It is *encoded*, not encrypted, so we put nothing secret in it.
- The **signature** is made with `JWT_SECRET`. If anyone changes the payload (e.g. puts another user's id), the signature no longer matches and `jwt.verify` rejects it.

So the server doesn't need to remember who is logged in: the token itself proves it.

---

## 11. Security choices

| Choice | Protects against |
|---|---|
| **bcrypt password hashing** (with salt, cost 10) | If the database leaks, attackers see hashes, not passwords. The same password gives a different hash each time, and bcrypt is deliberately slow, so guessing is expensive. |
| **Password never sent back** (`publicUser`) | The hash never reaches the browser. |
| **Same error for wrong email and wrong password** | Attackers can't find out which emails are registered. |
| **JWT signed with a secret** | Tokens can't be faked or edited. |
| **Token expires after 7 days** | A stolen token stops working eventually. |
| **httpOnly cookie** | JavaScript in the page can't read the token, so an XSS attack can't steal it. (Storing it in `localStorage` would allow that.) |
| **`sameSite: "lax"`** | The cookie isn't sent with form posts from other websites (CSRF protection). |
| **`secure` in production** | On the live site, the cookie only travels over HTTPS. |
| **Users can't register as admin** | Admin accounts only come from the seed script or the database. |
| **`requireRole` on admin routes** | A patient or doctor can't get the list of all users, even by calling the API directly (403). |
| **Checks on the server, not only the browser** | Frontend checks can be bypassed; backend checks can't. |
| **`.env` not committed** | Secrets aren't published on GitHub. |

Things we deliberately left out to keep the MVP simple (good next steps): rate limiting login attempts, stronger password rules, email verification, password reset, and letting admins manage users (change roles, disable accounts) from the dashboard.

---

## 12. Managing users in the database with Docker

MongoDB runs inside the Docker container, and the container includes **mongosh**, MongoDB's command-line shell. We can open it with `docker compose exec`. Run these commands from the project folder while the database is running (`npm run db:up`).

### Open the MongoDB shell

```bash
docker compose exec mongo mongosh agentic_hospital
```

- `docker compose exec mongo` = run a command inside the `mongo` container.
- `mongosh agentic_hospital` = open the shell on our database.

You'll see a prompt like `agentic_hospital>`. Type `exit` to leave.

### View users (inside mongosh)

```js
db.users.find()                                         // all users, all fields
db.users.find({}, { name: 1, email: 1, role: 1 })       // only name, email and role
db.users.find({ role: "doctor" })                       // only doctors
db.users.findOne({ email: "patient@hospital.test" })    // one user
db.users.countDocuments()                               // how many users
```

Notice the `password` field looks like `$2b$10$...`. That's the bcrypt hash: the real password is never stored.

### Run a single command without opening the shell

```bash
docker compose exec mongo mongosh agentic_hospital --quiet --eval 'db.users.find({}, { name: 1, email: 1, role: 1 })'
```

### Add users

**Option A (recommended): the seed script**

```bash
npm run seed
```

The seed script is a Node program that connects to the database in Docker and uses our `User` model, so passwords are hashed automatically. To add more demo users, add a line to the `demoUsers` list in `backend/src/seed.js` and run it again.

**Option B: register in the app.** Go to http://localhost:5173/register. This also hashes the password.

**Option C: insert directly with mongosh.** Inserting into the database directly **skips the model**, so the password would *not* be hashed and the user couldn't log in. We have to create the hash ourselves first:

```bash
# 1. Create a bcrypt hash of the password (run from the backend folder)
cd backend
node -e "import('bcryptjs').then(b => console.log(b.default.hashSync('password123', 10)))"
cd ..
```

Copy the printed hash (it starts with `$2b$10$`), then:

```bash
# 2. Open the shell
docker compose exec mongo mongosh agentic_hospital
```

```js
// 3. Insert the user, pasting your hash
db.users.insertOne({
  name: "Dr. New Doctor",
  email: "newdoctor@hospital.test",
  password: "PASTE_THE_HASH_HERE",
  role: "doctor",
  createdAt: new Date(),
  updatedAt: new Date()
})
```

The email must be lowercase, because the model saves emails in lowercase and login searches in lowercase.

### Change, delete, reset

```js
// Make someone an admin
db.users.updateOne({ email: "newdoctor@hospital.test" }, { $set: { role: "admin" } })

// Delete one user
db.users.deleteOne({ email: "newdoctor@hospital.test" })

// Delete ALL users (careful!)
db.users.deleteMany({})
```

To wipe the whole database and start fresh: `docker compose down -v`, then `npm run db:up` and `npm run seed`.

### Optional: a graphical tool

If you prefer clicking to typing, install **MongoDB Compass** (free) and connect to `mongodb://127.0.0.1:27017`. Open `agentic_hospital` → `users`.

---

## 13. Running the project locally, start to finish

### First time only

```bash
npm run install:all                     # install backend + frontend libraries
cp backend/.env.example backend/.env    # create the settings file, then edit JWT_SECRET
```

### Every time

| Step | Command | Where | You should see |
|---|---|---|---|
| 1 | Open **Docker Desktop** | | Docker running |
| 2 | `npm run db:up` | terminal 1 | `Container ... Started` |
| 3 | `npm run seed` (first time) | terminal 1 | `created: admin@hospital.test` ... |
| 4 | `npm run dev:api` | terminal 1 (keep open) | `MongoDB connected`, `API running on http://localhost:5000` |
| 5 | `npm run dev:web` | terminal 2 (keep open) | `Local: http://localhost:5173/` |
| 6 | Open http://localhost:5173 | browser | The login page |

### Try it

1. Open http://localhost:5000/ (or http://localhost:5000/api/health) → the backend answers that it is running.
1. Run `npm test` → 20 automated tests check every endpoint (on a separate test database).
1. Log in with `patient@hospital.test` / `password123` → you land on `/patient` and see the list of doctors. Type `/admin` in the address bar → you're sent back to `/patient`.
1. Log out, then log in with `admin@hospital.test` / `password123` → you land on `/admin` and see all users. (`doctor@hospital.test` lands on `/doctor`.)
2. Refresh the page → you're still logged in (the cookie + `/me`).
3. Log out → back to the login page.
4. Try `/dashboard` while logged out → redirected to `/login`.
5. Register a new account → then view it in the database ([section 12](#12-managing-users-in-the-database-with-docker)) and see the hashed password.
6. Try a wrong password, a 3-character password, or an email that already exists → the error message from the server appears.

Tip: in the browser, press **F12 → Network** to watch the requests to `/api/auth/...`, and **F12 → Application → Cookies** to see the `token` cookie.

### Stop

`Ctrl + C` in both terminals, then `docker compose stop`.

---

## 14. Deploying to Vercel

Online, there's no Vite dev server and no Docker. Instead:

```
Browser ──► Vercel (your-app.vercel.app)
              ├── /api/...   → serverless function (api/index.js → our Express app)
              └── everything else → the built React files (frontend/dist)
                                        │
                                        ▼
                                 MongoDB Atlas (cloud database)
```

- **`vercel.json`** tells Vercel to install both folders, build the frontend, serve `frontend/dist`, send `/api/...` to `api/index.js`, and send every other URL to `index.html` (so refreshing `/dashboard` works).
- **Serverless** means Vercel starts the backend only when a request comes in. It may start fresh for a request, so `app.js` checks the database connection on every request (`connectDB` does nothing if already connected).
- Frontend and backend share one address, just like with the Vite proxy locally, so the cookie works the same way.

Steps:

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas). Add a database user, allow network access from `0.0.0.0/0`, and copy the connection string.
2. Run `vercel login`, then `vercel` in the project folder (or import the GitHub repo on vercel.com).
3. In Vercel → Project → Settings → Environment Variables, add `MONGO_URI` (the Atlas string) and `JWT_SECRET`. Redeploy.
4. To create the demo accounts in Atlas, temporarily put the Atlas string in `backend/.env` as `MONGO_URI` and run `npm run seed`.

---

## 15. Troubleshooting

| Problem | Cause / fix |
|---|---|
| `npm run db:up` fails | Docker Desktop isn't running. Start it and wait. |
| Backend stops with a MongoDB connection error | The database isn't running: `npm run db:up`. |
| Login/register say "Server error" and the backend terminal shows `secretOrPrivateKey must have a value` | `JWT_SECRET` is missing in `backend/.env`. Add it and restart the backend. |
| Login shows "Something went wrong" or a JSON error | The backend isn't running (terminal 1). |
| `EADDRINUSE: port 5000 already in use` | Another backend is still running. Close that terminal. |
| A user added with mongosh can't log in | The password wasn't hashed, or the email has capital letters. See [section 12](#12-managing-users-in-the-database-with-docker). |
| Logged out after a week | The token expired (7 days). Log in again. |

---

## 16. Questions you might be asked

**Why MongoDB and not MySQL?**
Our data is simple documents (a user), and MongoDB stores them in the same JSON-like form JavaScript uses. Mongoose still gives us a schema and validation. A SQL database would work too; this choice keeps the whole stack in JavaScript.

**Why hash passwords instead of encrypting them?**
Encryption can be reversed with a key; hashing can't. We never need the original password: at login we just hash-compare. If the database leaks, nobody gets the passwords.

**Where is the token stored, and why not localStorage?**
In an httpOnly cookie. JavaScript can read `localStorage`, so a malicious script (XSS) could steal the token. An httpOnly cookie is invisible to JavaScript and the browser sends it automatically.

**How does the server know who is logged in?**
Every request carries the cookie with the JWT. `requireAuth` verifies its signature with `JWT_SECRET` and reads the user id inside it.

**If ProtectedRoute can be bypassed, is the app insecure?**
No. `ProtectedRoute` only decides which page to show. Data comes from the backend, which checks the token with `requireAuth` on every protected request.

**Why does the frontend call `/api/...` and not `http://localhost:5000/...`?**
Vite's proxy forwards `/api` to port 5000, so the browser sees one address. That keeps the cookie working without CORS configuration, and it matches production, where Vercel serves both on the same domain.

**Why Docker only for the database?**
It saves installing MongoDB and gives everyone the same version. Running the backend and frontend directly with Node is faster to develop with (instant reload, errors in the terminal).

**What happens when the token expires?**
`jwt.verify` fails, `/me` answers 401, and the user is sent to the login page.

**Why does `/api/auth/me` appear twice in the Network tab during development?**
React's `StrictMode` (in `main.jsx`) runs effects twice in development to help find bugs. It doesn't happen in the built version.

**How will appointments and the chatbot fit in?**
New models (e.g. `Appointment`), controllers and routes in the backend, protected with `requireAuth` and using `req.user` to know who is booking. New pages in the frontend use `apiRequest` and `useAuth()` the same way the auth pages do.
