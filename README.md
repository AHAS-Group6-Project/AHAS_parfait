# Agentic Hospital Appointment System

A MERN app (MongoDB, Express, React, Node) for booking hospital appointments with the help of a chatbot.

**Current stage: authentication only.** Users can register, log in, see a protected dashboard and log out. Appointments and the chatbot will be built on top of this.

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
  middleware/auth.js           requireAuth: blocks requests from users who are not logged in
  routes/auth.routes.js        maps URLs to controller functions
  seed.js                      creates demo users

frontend/src/
  main.jsx                     React entry point
  App.jsx                      which page shows for which URL
  api.js                       helper that calls the backend with fetch
  context/AuthContext.jsx      keeps the logged-in user, shares it with every page
  components/ProtectedRoute.jsx  sends guests to /login
  pages/LoginPage.jsx, RegisterPage.jsx, DashboardPage.jsx
```

## API

| Method | URL | What it does |
|---|---|---|
| POST | `/api/auth/register` | create an account (`name`, `email`, `password`, `role`) and log in |
| POST | `/api/auth/login` | log in (`email`, `password`) |
| POST | `/api/auth/logout` | log out (deletes the cookie) |
| GET | `/api/auth/me` | returns the logged-in user (protected) |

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
5. `ProtectedRoute.jsx` shows the dashboard if there is a user, otherwise it redirects to `/login`.

### 4. Logging out
1. The **Log out** button calls `POST /api/auth/logout`.
2. The server deletes the cookie, React sets the user to `null`, and the app goes back to `/login`.

### Why these choices
- **bcrypt**: if the database leaks, attackers only see hashes, not passwords.
- **JWT**: the server can check who you are without storing sessions.
- **httpOnly cookie**: JavaScript in the page cannot read the token, which protects it from XSS attacks.
- **Vite proxy** (`vite.config.js`): the frontend calls `/api/...` on its own address, so the cookie works without any CORS setup.
- **Roles**: anyone can register as a `patient` or `doctor`. `admin` accounts only come from the seed script.
