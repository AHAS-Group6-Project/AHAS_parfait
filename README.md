# Agentic Hospital Appointment System

A MERN app (MongoDB, Express, React, Node) for booking hospital appointments with the help of a chatbot.

**Current stage: authentication and role dashboards.** Users can register, log in and log out, and each role (patient, doctor, admin) gets its own dashboard. Appointments and the chatbot will be built on top of this.

📘 **Learn the code, file by file and line by line** (every library, every module, ports, request flow, self-test questions): [docs/CODE-WALKTHROUGH.md](docs/CODE-WALKTHROUGH.md)

📖 **Full explanation of the project** (tools and why we chose them, Docker, npm, Vite, React, how frontend and backend communicate, managing users in the database): [docs/PROJECT-GUIDE.md](docs/PROJECT-GUIDE.md)

## How to run

You need Node 20+ and MongoDB (Docker is easiest).

```bash
npm run install:all                     # install backend + frontend packages
cp backend/.env.example backend/.env    # then change JWT_SECRET to a long random string
npm run db:up                           # start MongoDB in Docker
npm run seed                            # create demo accounts
npm run dev:api                         # backend on http://localhost:5000
npm run dev:web                         # (second terminal) frontend on http://localhost:5173
```

Demo accounts (password `password123`): `admin@hospital.test`, `doctor@hospital.test`, `patient@hospital.test`.

## Testing the API

```bash
npm test
```

This runs [backend/tests/api.test.js](backend/tests/api.test.js) with Node's built-in test runner (nothing extra to install). The database must be running (`npm run db:up`). The tests use a separate database, `agentic_hospital_test`, which they delete at the end, so your real users are never touched.

The 19 tests cover every endpoint: successful requests, invalid input (400), wrong or missing login (401), wrong role (403) and duplicate email (409). They also check that passwords are stored as bcrypt hashes and never sent back to the browser.

## Deploying to Vercel

Everything runs as one Vercel project: the React app is served as a static site and the Express backend runs as a serverless function (`api/index.js`). The database is MongoDB Atlas (Vercel does not host MongoDB).

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas). Add a database user, allow access from anywhere (`0.0.0.0/0`), and copy the connection string.
2. Import the GitHub repo on [vercel.com](https://vercel.com) (or run `vercel` in the project folder). `vercel.json` already sets the build.
3. In the Vercel project settings, add the environment variables `MONGO_URI` (the Atlas string) and `JWT_SECRET` (a long random string), then redeploy.
4. To create the demo accounts in Atlas, run `npm run seed` once on your computer with `MONGO_URI` in `backend/.env` set to the Atlas string.

## Files

```
vercel.json                    tells Vercel how to build and where /api goes
api/index.js                   the backend's entry point on Vercel

backend/src/
  app.js                       creates the Express app and mounts the routes
  server.js                    runs the app on your computer
  config/db.js                 connects to MongoDB
  models/User.js               what a user looks like + password hashing
  controllers/auth.controller.js   register, login, logout, me
  controllers/user.controller.js   list all users (admin), list doctors
  middleware/auth.js           requireAuth (must be logged in), requireRole (must have a role)
  routes/auth.routes.js        maps /api/auth URLs to controller functions
  routes/user.routes.js        maps /api/users URLs to controller functions
  seed.js                      creates demo users

frontend/src/
  main.jsx                     React entry point
  App.jsx                      which page shows for which URL
  api.js                       helper that calls the backend with fetch
  context/AuthContext.jsx      keeps the logged-in user, shares it with every page
  components/ProtectedRoute.jsx  sends guests to /login and wrong roles to their own dashboard
  components/Navbar.jsx        top bar with the user's name and Log out
  pages/LoginPage.jsx, RegisterPage.jsx
  pages/DashboardPage.jsx      sends each user to the dashboard of their role
  pages/AdminDashboard.jsx, DoctorDashboard.jsx, PatientDashboard.jsx
```

## Dashboards

| URL | Who can open it | What it shows |
|---|---|---|
| `/patient` | patients | the list of doctors, and a placeholder for appointments (next stage) |
| `/doctor` | doctors | their profile, and a placeholder for appointments (next stage) |
| `/admin` | admins | user counts per role and a table of all users |

After logging in, everyone goes to `/dashboard`, which redirects to the right page for their role. Opening another role's page sends you back to your own.

### How to access the admin dashboard

Admins can't sign up through the Register page (otherwise anyone could make themselves admin). There are two ways to get an admin account:

1. **Use the demo admin:** run `npm run seed`, then log in with `admin@hospital.test` / `password123`. You land on `/admin`.
2. **Promote an existing account** in the database. Open the MongoDB shell:
   ```bash
   docker compose exec mongo mongosh agentic_hospital
   ```
   then type:
   ```js
   db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
   ```
   Type `exit`, then refresh the app: you now land on `/admin`.

The admin page is protected twice: the frontend only shows `/admin` to admins, and the backend refuses `GET /api/users` (403) to anyone who isn't an admin.

## API

| Method | URL | Who | What it does |
|---|---|---|---|
| GET | `/` and `/api/health` | anyone | shows that the backend is running (open http://localhost:5000/ in the browser) |
| POST | `/api/auth/register` | anyone | create an account (`name`, `email`, `password`, `role`) and log in |
| POST | `/api/auth/login` | anyone | log in (`email`, `password`) |
| POST | `/api/auth/logout` | anyone | log out (deletes the cookie) |
| GET | `/api/auth/me` | logged in | returns the logged-in user |
| GET | `/api/users` | admin | all users, without passwords |
| GET | `/api/users/doctors` | logged in | the list of doctors |

## How authentication works, step by step

### 1. Registering
1. The user fills in the form on `RegisterPage.jsx` and clicks **Register**.
2. `register()` in `AuthContext.jsx` sends the data to `POST /api/auth/register`.
3. `register()` in `auth.controller.js` checks the fields, checks the email is not already used, then calls `User.create(...)`.
4. Before saving, the `pre("save")` hook in `User.js` replaces the password with a **bcrypt hash**. The real password is never stored.
5. The controller creates a **JWT** (a signed token containing the user's id) and puts it in an **httpOnly cookie**.
6. The browser now has the cookie, and React stores the user in state, then goes to `/dashboard`.

### 2. Logging in
1. `LoginPage.jsx` sends the email and password to `POST /api/auth/login`.
2. The controller finds the user by email and uses `comparePassword()` (bcrypt) to check the password against the hash.
3. If it matches, a new token cookie is set, exactly like in registration.
4. The error message is the same for "no such email" and "wrong password", so nobody can find out which emails are registered.

### 3. Visiting a protected page
1. When the app opens, `AuthContext.jsx` calls `GET /api/auth/me`.
2. The browser automatically sends the cookie with the request.
3. `requireAuth` in `middleware/auth.js` reads the cookie, verifies the token with `JWT_SECRET`, loads the user and puts it on `req.user`.
4. `me()` returns that user. If anything fails, the server answers `401` and React treats the visitor as a guest.
5. `ProtectedRoute.jsx` shows the dashboard if there is a user, otherwise it redirects to `/login`. If the page is for another role, it redirects to the user's own dashboard.

### 4. Logging out
1. The **Log out** button calls `POST /api/auth/logout`.
2. The server deletes the cookie, React sets the user to `null`, and the app goes back to `/login`.

### Why these choices
- **bcrypt**: if the database leaks, attackers only see hashes, not passwords.
- **JWT**: the server can check who you are without storing sessions.
- **httpOnly cookie**: JavaScript in the page cannot read the token, which protects it from XSS attacks.
- **Vite proxy** (`vite.config.js`): the frontend calls `/api/...` on its own address, so the cookie works without any CORS setup.
- **Roles**: anyone can register as a `patient` or `doctor`. `admin` accounts only come from the seed script.
