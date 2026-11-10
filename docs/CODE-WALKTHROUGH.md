# Code Walkthrough: Understand Every Part of the Project

This document explains **every file, every library and every important line** of the project, from installing it to how a click in the browser reaches the database and comes back.

> **Version note.** Parts 1 to 10 explain the core of the system (tools, libraries, authentication, middleware, routes, React basics). They were written before appointments, the booking assistant and the new dashboards were added; where they mention the old pages (`/patient`, `/doctor`, `/admin`, `Navbar.jsx`, `DashboardPage.jsx`), those were replaced. **[Part 11](#part-11-the-full-system-appointments-assistant-dashboards)** explains everything that was added.

**How to study it:** read the parts in order. Part 1 gives you the vocabulary, Part 2 the tools, Part 3 the libraries. Parts 4 to 6 go through the code file by file (open each file next to this document). Part 7 follows real requests through all the files at once. Part 10 has questions to test yourself.

---

## Contents

- [Part 1. The basic ideas](#part-1-the-basic-ideas)
- [Part 2. The tools: Node.js, npm, Docker, Git](#part-2-the-tools-nodejs-npm-docker-git)
- [Part 3. Every library and why we chose it](#part-3-every-library-and-why-we-chose-it)
- [Part 4. Files at the root of the project](#part-4-files-at-the-root-of-the-project)
- [Part 5. The backend, file by file](#part-5-the-backend-file-by-file)
- [Part 6. The frontend, file by file](#part-6-the-frontend-file-by-file)
- [Part 7. Following a request from click to database and back](#part-7-following-a-request-from-click-to-database-and-back)
- [Part 8. Ports and addresses](#part-8-ports-and-addresses)
- [Part 9. Glossary](#part-9-glossary)
- [Part 10. Test yourself](#part-10-test-yourself)
- [Part 11. The full system: appointments, assistant, dashboards](#part-11-the-full-system-appointments-assistant-dashboards)
- [Part 12. Security, and the chatbot switch](#part-12-security-and-the-chatbot-switch)

---

# Part 1. The basic ideas

### 1.1 Frontend, backend, database

A web application is usually split into three programs:

```
   FRONTEND                      BACKEND                        DATABASE
   (React, in the browser)       (Express, on Node.js)          (MongoDB, in Docker)
   What the user sees.    ───►   The "brain". Checks     ───►   Stores the data
   Pages, forms, buttons. ◄───   passwords, decides who  ◄───   (our user accounts).
                                 may do what.
```

- The **frontend** runs **in the user's browser**. Anyone can open the browser's developer tools and change it, so it can **never be trusted** with security decisions.
- The **backend** (also called the **server** or the **API**) runs on our machine or on Vercel. The user cannot change it. **All security checks happen here.**
- The **database** stores data permanently. Only the backend talks to it.

### 1.2 Client and server, request and response

The browser is the **client**: it asks. The backend is the **server**: it answers. Every exchange is one **request** and one **response**.

### 1.3 HTTP: how the browser and the server talk

A request contains:

| Part | Example | Meaning |
|---|---|---|
| **Method** | `GET`, `POST` | What kind of action. `GET` = "give me something". `POST` = "here is some data, do something with it". |
| **URL / path** | `/api/auth/login` | Which thing we're talking about. |
| **Headers** | `Content-Type: application/json`, `Cookie: token=...` | Extra information about the request. |
| **Body** | `{"email":"a@b.com","password":"..."}` | The data sent (only for POST and similar). |

A response contains a **status code**, headers and a body:

| Code | Meaning | When our app uses it |
|---|---|---|
| 200 | OK | Everything worked |
| 201 | Created | A new account was created |
| 400 | Bad Request | A field is missing or invalid |
| 401 | Unauthorized | Not logged in, or wrong password |
| 403 | Forbidden | Logged in, but your role is not allowed |
| 404 | Not Found | That address doesn't exist |
| 409 | Conflict | The email is already registered |
| 500 | Server Error | Something unexpected broke on the server |

This is why typing `http://localhost:5000/api/auth/register` in the address bar says "Cannot GET": the address bar always sends **GET**, but that address only accepts **POST**.

### 1.4 JSON

**JSON** (JavaScript Object Notation) is the text format the frontend and backend use to exchange data. It looks like a JavaScript object:

```json
{ "user": { "id": "6adf...", "name": "Test Patient", "role": "patient" } }
```

`JSON.stringify(object)` turns an object into JSON text; `JSON.parse(text)` (or `response.json()`) turns it back.

### 1.5 API

An **API** (Application Programming Interface) is the list of addresses the backend offers, and what each one does. Our API:

| Method | Path | What it does | Who can use it |
|---|---|---|---|
| GET | `/` and `/api/health` | Says the backend is running | anyone |
| POST | `/api/auth/register` | Create an account and log in | anyone |
| POST | `/api/auth/login` | Log in | anyone |
| POST | `/api/auth/logout` | Log out | anyone |
| GET | `/api/auth/me` | Who am I? | logged-in users |
| GET | `/api/users` | All users | admins only |
| GET | `/api/users/doctors` | All doctors | logged-in users |

Paths are grouped by topic (`/api/auth/...`, `/api/users/...`). This style of API is called **REST**: URLs name *things*, and the HTTP method says *what to do* with them.

### 1.6 localhost and ports

- **localhost** (or `127.0.0.1`) means "this computer".
- A **port** is a numbered door on a computer. Several programs can run at the same time if each listens on a different port. See [Part 8](#part-8-ports-and-addresses).

### 1.7 Library, framework, package, module

| Word | Meaning | Example |
|---|---|---|
| **Library** | Code written by others that **we call** when we need it | bcryptjs: we call `bcrypt.hash()` |
| **Framework** | Code that gives the structure and **calls our code** | Express calls our route functions when a request arrives |
| **Package** | A library or framework published on npm, installed with `npm install` | `express`, `react` |
| **Module** | One JavaScript file that **exports** things and **imports** things from other files | `User.js` exports the User model |

### 1.8 Modules: `import` and `export`

Every file in this project is a module:

```js
// User.js
export default mongoose.model("User", userSchema);   // the file's main export

// auth.js
export async function requireAuth(...) { ... }      // a "named" export
export function requireRole(...) { ... }            // another named export
```

```js
import User from "../models/User.js";                         // import the default export (any name)
import { requireAuth, requireRole } from "../middleware/auth.js"; // import named exports (exact names, in { })
import express from "express";                                  // import a package from node_modules
```

- A path starting with `./` or `../` is **our own file**.
- A name without a path (`"express"`) is a **package** from `node_modules`.
- `"node:test"`, `"node:assert"` are modules **built into Node.js**.

### 1.9 async / await

Talking to the database or the network takes time. JavaScript doesn't stop and wait; it gets a **Promise** (a "result that will arrive later").

```js
const user = await User.findOne({ email });   // wait here until the database answers
```

- `await` waits for a Promise and gives its result.
- `await` can only be used inside a function marked `async` (or at the top level of a module, as in `server.js`).
- `try { ... } catch (error) { ... }`: if something inside `try` fails (for example the database is down), the code jumps to `catch` instead of crashing.

### 1.10 Cookies

A **cookie** is a small piece of text the server asks the browser to store (`Set-Cookie` header). The browser then **sends it back automatically** with every request to the same site (`Cookie` header). We use one cookie, named `token`, to remember who is logged in.

### 1.11 Hashing (for passwords)

A **hash** is a one-way transformation: `"secret1"` → `"$2b$10$GW9YTmnZ..."`. You can't go back from the hash to the password. To check a password at login, we hash what the user typed and compare. We use **bcrypt** for this ([3.1](#bcryptjs)).

### 1.12 JWT (JSON Web Token)

A **JWT** is a signed piece of text that proves who you are, like a stamped visitor pass. It contains your user id and an expiry date, and is signed with a secret key only the server knows. If anyone changes it, the signature no longer matches and the server rejects it. We use **jsonwebtoken** for this ([3.1](#jsonwebtoken)).

### 1.13 Environment variables

Settings that change between computers or must stay secret (database address, secret key) are not written in the code. They are **environment variables**, read in the code with `process.env.NAME`. On our computer they come from the file `backend/.env`; on Vercel, from the project settings.

---

# Part 2. The tools: Node.js, npm, Docker, Git

### 2.1 Node.js

Browsers can run JavaScript, but a server isn't a browser. **Node.js** is a program that runs JavaScript **outside the browser**, on a computer or server. Our backend, our seed script, our tests and even the frontend tools (Vite, ESLint) all run on Node.js.

**Why:** with Node.js, the frontend and the backend are both written in JavaScript, so we only need one language.

Useful Node.js features we use directly:

| Feature | Where | What it does |
|---|---|---|
| `node --watch` | `npm run dev` (backend) | Restarts the server automatically when you save a file |
| `--env-file-if-exists=.env` | backend scripts | Loads `.env` into `process.env` (built-in replacement for the `dotenv` package) |
| `node --test` | `npm test` | Node's built-in test runner |
| `fetch` | tests | Built-in function to send HTTP requests |
| `process.env` | everywhere | Access to environment variables |

### 2.2 npm (Node Package Manager)

npm comes with Node.js. It has two jobs.

**Job 1: install packages.**

```bash
npm install
```

reads `package.json`, downloads every package listed in `dependencies` and `devDependencies` (and the packages *they* need) into the **`node_modules`** folder.

**Job 2: run scripts.** `npm run <name>` runs the command written under `"scripts"` in `package.json`. (`npm test` and `npm start` are shortcuts for `npm run test` and `npm run start`.)

### 2.3 package.json, package-lock.json, node_modules

| File / folder | What it is | Commit to git? |
|---|---|---|
| `package.json` | The project's ID card: name, scripts, and the list of packages it needs | ✅ yes |
| `package-lock.json` | The **exact** version of every package installed (including sub-packages), so everyone gets the same versions | ✅ yes, never edit by hand |
| `node_modules/` | The downloaded packages themselves. Huge (thousands of files) and can always be recreated with `npm install` | ❌ no (it's in `.gitignore`) |

**Version numbers.** `"express": "^5.3.0"` means "version 5.3.0 or any later **5.x.x**". The `^` (caret) allows updates that don't break compatibility (same first number). Versions follow `MAJOR.MINOR.PATCH`: a new MAJOR can break code, MINOR adds features, PATCH fixes bugs.

**dependencies vs devDependencies.**
- `dependencies`: needed **when the app runs** (express, react...).
- `devDependencies`: only needed **while developing** (vite, eslint...). The final website doesn't contain them.

### 2.4 Why three package.json files?

| File | Contains |
|---|---|
| `package.json` (root) | Only **shortcut scripts**, so you can run everything from the main folder |
| `backend/package.json` | The backend's packages and scripts |
| `frontend/package.json` | The frontend's packages and scripts |

The backend and frontend are **two separate programs** with different needs, so each has its own packages and its own `node_modules`.

### 2.5 Installation, step by step

```bash
npm run install:all
```

This root script runs `npm --prefix backend install && npm --prefix frontend install`:
- `--prefix backend` = "run this npm command inside the `backend` folder".
- `&&` = "then, if it succeeded, run the next command".

Result: `backend/node_modules` and `frontend/node_modules` are created.

### 2.6 Docker

**Docker** runs programs inside **containers**: isolated boxes that contain a program and everything it needs.

- An **image** is a template (like an installer). We use the official image `mongo:7` (MongoDB version 7).
- A **container** is a running copy of an image.
- A **volume** is storage that survives when the container is removed, so the data is kept.

**Why Docker for MongoDB:** we don't have to install and configure MongoDB on Windows; one command starts it; every team member gets exactly the same version. See [`docker-compose.yml`](#43-docker-composeyml).

### 2.7 Git, GitHub, .gitignore, .gitattributes

- **Git** records the history of the project (each **commit** is a saved version).
- **GitHub** hosts the repository online so the team can share it.
- **`.gitignore`** lists files Git must **never** save (secrets, downloaded packages, build output).
- **`.gitattributes`** contains `* text=auto`: Git normalizes line endings (Windows uses CRLF, Mac/Linux LF). That's why you sometimes see "LF will be replaced by CRLF" warnings: harmless.

---

# Part 3. Every library and why we chose it

## 3.1 Backend libraries (`backend/package.json`)

### express

| | |
|---|---|
| **What** | The web **framework** for Node.js. It receives HTTP requests and sends responses. |
| **What we use** | `express()` to create the app, `app.use()` to add middleware, `app.get()` / `router.post()` to define routes, `express.json()` to read JSON bodies, `Router()` to group routes, `res.json()` / `res.status()` / `res.cookie()` to answer. |
| **Why** | The most used Node.js framework: simple, minimal, huge amount of documentation and examples. Version 5 also catches errors from `async` functions automatically. |
| **Alternatives** | Fastify (faster, less common in courses), NestJS (much more complex), plain Node `http` (too low-level). |

### mongoose

| | |
|---|---|
| **What** | A library to use **MongoDB** from Node.js. It's an **ODM** (Object Document Mapper): it turns database documents into JavaScript objects and back. |
| **What we use** | `mongoose.connect()`, `new mongoose.Schema()` (the shape of a user), `mongoose.model()`, and queries: `User.create()`, `User.findOne()`, `User.findById()`, `User.find()`, `.select()`, `.sort()`, plus the `pre("save")` hook. |
| **Why** | MongoDB itself accepts any shape of data. Mongoose adds a **schema**: required fields, allowed values, automatic lowercase emails, timestamps, and code that runs before saving (to hash passwords). |
| **Alternative** | The official `mongodb` driver (no schema, more code to write ourselves). |

<a id="bcryptjs"></a>
### bcryptjs

| | |
|---|---|
| **What** | Password **hashing** with the bcrypt algorithm. |
| **What we use** | `bcrypt.hash(password, 10)` when saving, `bcrypt.compare(typed, storedHash)` at login. |
| **Why** | bcrypt is the industry standard for passwords: it adds a random **salt** (same password → different hash) and is deliberately **slow** (cost 10 = 2¹⁰ rounds), which makes guessing millions of passwords impractical. `bcryptjs` is written in pure JavaScript, so it installs on any computer without compiling anything (the `bcrypt` package needs C++ build tools, which often fail on Windows). |
| **Hash format** | `$2b$10$` + 22 characters of salt + 31 characters of hash. `2b` = bcrypt version, `10` = cost. |

<a id="jsonwebtoken"></a>
### jsonwebtoken

| | |
|---|---|
| **What** | Creates and checks **JWTs** (signed tokens). |
| **What we use** | `jwt.sign({ id }, secret, { expiresIn: "7d" })` at login, `jwt.verify(token, secret)` on protected routes. |
| **Why** | Lets the server know who is making each request **without storing sessions**: the token itself is the proof. Standard, simple, widely used. |
| **Alternative** | Server-side sessions (`express-session`), which need a session store. |

### cookie-parser

| | |
|---|---|
| **What** | Express **middleware** that reads the `Cookie` header and puts the cookies in `req.cookies`. |
| **What we use** | `app.use(cookieParser())`, then `req.cookies.token` in `requireAuth`. |
| **Why** | Without it, Express gives us the raw text `"token=eyJ...; other=..."` and we'd have to split it ourselves. |

## 3.2 Frontend libraries (`frontend/package.json` → `dependencies`)

### react

| | |
|---|---|
| **What** | A **library** for building user interfaces out of **components** (functions that return what to display). |
| **What we use** | Components, JSX, and **hooks**: `useState` (remember a value), `useEffect` (run code after the page appears), `createContext` / `useContext` (share data with all pages), `StrictMode`. |
| **Why** | The most popular UI library. When data changes (`setUser(...)`), React updates the screen automatically; no manual DOM manipulation. Reusable components (the same `Navbar` on all dashboards). |
| **Alternatives** | Vue, Angular, Svelte. React is the "R" in MERN and the most taught. |

### react-dom

| | |
|---|---|
| **What** | The part of React that draws components **in a web page** (React itself can also target mobile apps). |
| **What we use** | `createRoot(...).render(<App />)` in `main.jsx`, once. |

### react-router-dom

| | |
|---|---|
| **What** | **Page navigation** for React: shows a different component for each URL, without reloading the page. |
| **What we use** | `BrowserRouter`, `Routes`, `Route` (URL → page), `Navigate` (redirect), `Link` (a link that doesn't reload), `useNavigate()` (go to a page from code). |
| **Why** | React alone has no notion of pages/URLs. React Router is the standard solution. |

## 3.3 Frontend development tools (`devDependencies`)

These are only used **while developing**. None of them is in the final website.

| Package | What it is | Why we have it |
|---|---|---|
| **vite** | The development server and build tool | See below. |
| **@vitejs/plugin-react** | Vite plugin for React | Converts **JSX** into normal JavaScript the browser understands, and enables **Fast Refresh** (your edit appears in the browser without losing the page's state). |
| **eslint** | A **linter**: reads the code and warns about mistakes | Catches bugs early (unused variables, typos, wrong hook usage). Run with `npm run lint`. |
| **@eslint/js** | ESLint's recommended JavaScript rules | Used in `eslint.config.js` (`js.configs.recommended`). |
| **eslint-plugin-react-hooks** | Rules for React hooks | Warns if hooks are used incorrectly (for example inside an `if`), or if a `useEffect` forgets a dependency. |
| **eslint-plugin-react-refresh** | Rule for Fast Refresh | Warns when a file exports something other than components, which breaks Fast Refresh. (That's why `AuthContext.jsx` has an `eslint-disable` comment above `useAuth`.) |
| **globals** | A list of global variable names | Tells ESLint that `window`, `document`, `fetch` exist in the browser, so it doesn't report them as unknown. |
| **@types/react**, **@types/react-dom** | TypeScript type descriptions of React | We write JavaScript, not TypeScript, but VS Code uses these to give **autocomplete and hints** while typing. They came with the Vite React template. |

### Vite in detail

**Vite** (French for "fast") does three things:

1. **Development server** (`npm run dev:web` → `vite`): serves the app at `http://localhost:5173`, and updates the page **instantly** when you save a file (Hot Module Replacement).
2. **Proxy**: forwards every request starting with `/api` to the backend on port 5000 (see [`vite.config.js`](#62-viteconfigjs)).
3. **Build** (`npm run build` → `vite build`): converts JSX, combines and compresses all files into a few optimized files in `frontend/dist/`. That folder is what Vercel publishes.

**Why Vite:** it starts in under a second (older tools like Create React App took much longer and are no longer maintained), and it's now the officially recommended way to start a React project.

## 3.4 Other technologies (not npm packages)

| Technology | Role | Why |
|---|---|---|
| **MongoDB** | The database. Stores data as **documents** (like JSON objects) inside **collections** (our `users` collection) inside a **database** (`agentic_hospital`). | A user is naturally a document. No tables or SQL to learn, and it fits JavaScript. The "M" in MERN. |
| **Docker** | Runs MongoDB locally | See [2.6](#26-docker). |
| **MongoDB Compass** | Graphical tool to view and edit the database | Easier than typing commands. |
| **Vercel** | Hosting | Hosts the frontend and the backend together, free. |
| **MongoDB Atlas** | MongoDB in the cloud | The database for the hosted version (Vercel doesn't host databases). |
| **Plain CSS** | Styling | No CSS framework (no Tailwind, no Bootstrap): one file, `index.css`, that anyone can read. |

---

# Part 4. Files at the root of the project

```
Agentic-Hospital-Appointment-System/
├── package.json          shortcut scripts
├── package-lock.json     (root, almost empty: the root has no packages)
├── .gitignore            files Git must not save
├── .gitattributes        line-ending rule
├── docker-compose.yml    how to run MongoDB in Docker
├── vercel.json           how Vercel builds and serves the project
├── api/index.js          the backend's entry point on Vercel
├── README.md             short project description and commands
├── docs/                 documentation (this file, the guide, the Word documents)
├── backend/              the Express API
└── frontend/             the React app
```

### 4.1 `package.json` (root)

```json
{
  "name": "agentic-hospital-appointment-system",
  "private": true,
  "type": "module",
  "scripts": {
    "install:all": "npm --prefix backend install && npm --prefix frontend install",
    "db:up": "docker compose up -d mongo",
    "seed": "npm --prefix backend run seed",
    "test": "npm --prefix backend test",
    "dev:api": "npm --prefix backend run dev",
    "dev:web": "npm --prefix frontend run dev"
  }
}
```

- `"private": true`: prevents publishing this project to npm by accident.
- `"type": "module"`: JavaScript files use `import`/`export` (modern ES modules) instead of the old `require()`. Needed for `api/index.js`.
- `scripts`: each one just runs a command in the right folder, so you never need to `cd`:

| Command | Runs | Does |
|---|---|---|
| `npm run install:all` | `npm install` in backend and frontend | Downloads all packages |
| `npm run db:up` | `docker compose up -d mongo` | Starts MongoDB (`-d` = in the background) |
| `npm run seed` | backend's `seed` script | Creates the demo accounts |
| `npm test` | backend's `test` script | Runs the 20 automated API tests |
| `npm run dev:api` | backend's `dev` script | Starts the backend on port 5000 |
| `npm run dev:web` | frontend's `dev` script | Starts the frontend on port 5173 |

### 4.2 `.gitignore` (root)

```
node_modules
.vercel
~$*
```

- `node_modules`: downloaded packages, recreated by `npm install`.
- `.vercel`: a local folder the Vercel CLI creates.
- `~$*`: temporary lock files Word creates while a `.docx` is open.

There are also `backend/.gitignore` (ignores `node_modules` and **`.env`**, so secrets never reach GitHub) and `frontend/.gitignore` (from the Vite template: ignores `node_modules`, `dist`, log files and editor folders).

### 4.3 `docker-compose.yml`

```yaml
services:
  mongo:                       # a service called "mongo"
    image: mongo:7             # use the official MongoDB 7 image
    restart: unless-stopped    # restart it automatically (e.g. after a reboot) unless we stopped it
    ports:
      - "27017:27017"          # computer port 27017 → container port 27017
    volumes:
      - mongo-data:/data/db    # store the database files in the "mongo-data" volume

volumes:
  mongo-data:                  # declare the volume
```

- **ports**: MongoDB listens on 27017 *inside* the container. The mapping makes it reachable at `localhost:27017` from our computer (by the backend, by Compass).
- **volumes**: `/data/db` is where MongoDB writes its files inside the container. Mapping it to a volume means the users survive when the container is removed or recreated.

Commands: `npm run db:up` (start), `docker compose stop` (stop, data kept), `docker compose down -v` (remove **and delete all data**).

### 4.4 `vercel.json`

```json
{
  "installCommand": "npm --prefix backend install && npm --prefix frontend install",
  "buildCommand": "npm --prefix frontend run build",
  "outputDirectory": "frontend/dist",
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Instructions for Vercel when it deploys:
1. **install** the packages of both folders;
2. **build** the frontend (creates `frontend/dist`);
3. **publish** `frontend/dist` as the website;
4. **rewrites** (checked in order):
   - any `/api/...` address → the serverless function in `api/index.js` (our backend);
   - any other address → `index.html`, so that React Router can show the right page (otherwise refreshing `/patient` would give "404 Not Found").

### 4.5 `api/index.js`

```js
import app from "../backend/src/app.js";
export default app;
```

On Vercel, every file in a root `api/` folder becomes a **serverless function**: Vercel starts it only when a request arrives. An Express `app` is itself a function that handles a request, so we simply export it. The backend therefore runs the **same code** on Vercel and on our computer.

---

# Part 5. The backend, file by file

### 5.0 How the backend is organized

```
backend/
├── package.json
├── .env              secret settings (never committed)
├── .env.example      template of .env (committed, no real secrets)
├── src/
│   ├── server.js         starts the server on your computer
│   ├── app.js            creates the Express app: middleware + routes
│   ├── config/db.js      connects to MongoDB
│   ├── models/User.js    the shape of a user + password hashing
│   ├── middleware/auth.js       requireAuth + requireRole (the guards)
│   ├── controllers/auth.controller.js   register, login, logout, me
│   ├── controllers/user.controller.js   listUsers, listDoctors
│   ├── routes/auth.routes.js    which URL → which controller
│   ├── routes/user.routes.js
│   └── seed.js           creates demo accounts
└── tests/api.test.js     automated tests
```

The folders follow a common pattern, a simplified **MVC** (Model, View, Controller). A request goes through them in this order:

```
request ─► app.js ─► routes ─► middleware ─► controller ─► model ─► MongoDB
                                                  │
response ◄────────────────────────────────────────┘
```

| Folder | Role | Analogy (a hospital reception) |
|---|---|---|
| **config** | Settings and connections (here: the database) | The building's utilities |
| **models** | The shape of the data and rules about it | The patient record form |
| **routes** | Which address goes to which function | The signs: "Registration → desk 1" |
| **middleware** | Checks that run **before** the controller | The security guard checking your badge |
| **controllers** | The actual work for each request | The receptionist who handles your request |

Separating them keeps each file small and with one job. To add a feature (appointments), you add a model, a controller and a route file, without touching the others.

### 5.1 `backend/package.json`

```json
"type": "module",
"main": "src/server.js",
"scripts": {
  "dev":   "node --watch --env-file-if-exists=.env src/server.js",
  "start": "node --env-file-if-exists=.env src/server.js",
  "seed":  "node --env-file-if-exists=.env src/seed.js",
  "test":  "node --test tests/"
},
"dependencies": { "bcryptjs", "cookie-parser", "express", "jsonwebtoken", "mongoose" }
```

- `"main"`: the program's entry file.
- `dev`: for development; `--watch` restarts on every save.
- `start`: for production (no watching).
- `--env-file-if-exists=.env`: loads `.env` into `process.env` if the file exists (on Vercel there's no `.env`; the values come from the project settings).
- `test`: runs every test file in `tests/` with Node's built-in runner.

### 5.2 `.env` and `.env.example`

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/agentic_hospital
JWT_SECRET=change-me-to-a-long-random-string
```

| Variable | Meaning |
|---|---|
| `PORT` | The port the backend listens on. |
| `MONGO_URI` | Where the database is: protocol `mongodb://`, address `127.0.0.1` (this computer), port `27017`, database name `agentic_hospital`. |
| `JWT_SECRET` | The key used to sign login tokens. Whoever knows it can create fake tokens, so it must be long, random and **never shared**. |

`.env` is in `backend/.gitignore`, so it's **never committed**. `.env.example` is the committed template, so a teammate knows which variables to create.

### 5.3 `src/server.js`: start the server (on your computer)

```js
import app from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = process.env.PORT || 5000;

await connectDB();
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
```

| Line | Explanation |
|---|---|
| `import app from "./app.js"` | Get the configured Express app. |
| `process.env.PORT \|\| 5000` | Use the `PORT` from `.env`; if it's missing, use 5000. `\|\|` means "or, if the first is empty". |
| `await connectDB()` | Connect to MongoDB **first**. If the database is down, the program stops here with a clear error, instead of starting and failing on every request. (`await` at the top level of a file is allowed in ES modules.) |
| `app.listen(PORT, ...)` | Start listening for HTTP requests on that port. The function runs once the server is ready and prints the message. The `` `...${PORT}` `` syntax is a **template string**: it inserts the value. |

**Why separate `server.js` and `app.js`?** `app.js` only *builds* the app; `server.js` *runs* it. Vercel runs the app its own way (through `api/index.js`) and the tests start it on a random port, so the app must be usable without `server.js`.

### 5.4 `src/app.js`: build the Express app

```js
import cookieParser from "cookie-parser";
import express from "express";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";

const app = express();
```

`express()` creates an empty application. Then we add things to it **in order**; every request goes through them from top to bottom.

```js
app.use(express.json());
app.use(cookieParser());
```

- `app.use(fn)` adds a **middleware**: a function that every request passes through.
- `express.json()`: when a request has `Content-Type: application/json`, reads the body text and converts it into an object in **`req.body`**. Without it, `req.body` would be `undefined` in our controllers.
- `cookieParser()`: reads the `Cookie` header into **`req.cookies`** (so `req.cookies.token` works).

```js
app.get("/", (req, res) => {
  res.json({ message: "Hospital Appointment API is running", health: "/api/health" });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});
```

- `app.get(path, handler)`: when a **GET** request arrives on exactly this path, call the handler.
- Every handler receives **`req`** (the request: body, cookies, URL...) and **`res`** (the response we build).
- `res.json(object)` sends the object as JSON with status 200.
- `new Date().toISOString()`: the current time, e.g. `2026-10-27T12:42:27.218Z`.
- These two routes are placed **before** the database middleware below, so they answer even without the database: they show that the server itself is alive.

```js
app.use(async (req, res, next) => {
  await connectDB();
  next();
});
```

A middleware we wrote ourselves: make sure the database is connected, then call **`next()`**, which means "continue to the next middleware/route". If a middleware doesn't call `next()` and doesn't answer, the request hangs forever.

Why on every request? On Vercel, the backend can start fresh for any request (serverless), so `server.js` never runs there. `connectDB()` does nothing if already connected, so it costs nothing on our computer.

```js
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);

export default app;
```

- **Mounts** the routers: every path in `authRoutes` gets the prefix `/api/auth` (`/login` becomes `/api/auth/login`).
- If no route matches, Express 5 answers automatically `404 Cannot GET /something`.

### 5.5 `src/config/db.js`: connect to MongoDB

```js
import mongoose from "mongoose";

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
}
```

- `mongoose.connection.readyState`: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting. If already connected, `return` (stop the function).
- `mongoose.connect(uri)`: opens the connection. Mongoose keeps it open and reuses it for every query.
- Named export (`export async function`), so it's imported with `{ connectDB }`.

### 5.6 `src/models/User.js`: the User model

A **model** describes one kind of data and gives us functions to read/write it.

```js
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["patient", "doctor", "admin"], default: "patient" },
  },
  { timestamps: true }
);
```

A **schema** is the shape of a document:

| Option | Meaning |
|---|---|
| `type: String` | The value must be text. |
| `required: true` | Saving fails if it's missing. |
| `unique: true` | MongoDB creates a **unique index**: two users can't have the same email. |
| `lowercase: true` | `John@Mail.com` is saved as `john@mail.com`, so login isn't case-sensitive. |
| `enum: [...]` | Only these values are allowed. |
| `default: "patient"` | Value used if none is given. |
| `{ timestamps: true }` | Adds `createdAt` and `updatedAt` automatically. |

MongoDB also adds `_id` (a unique **ObjectId**) to every document, and Mongoose adds `__v` (an internal version counter).

```js
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});
```

A **hook** (or "middleware" of Mongoose): code that runs automatically **before** (`pre`) every `save`.
- `this` = the user being saved. That's why we write `function` and not an arrow function `() =>`: arrow functions don't have their own `this`.
- `isModified("password")`: only hash when the password was set or changed. Otherwise, saving a user for another reason (e.g. changing the name) would hash the hash again, and the user could never log in.
- `bcrypt.hash(password, 10)`: 10 = cost factor.

Because of this hook, **every** way of creating a user through the model (register, seed, tests) stores a hash. (Inserting directly in Compass skips the model, which is why that password couldn't log in.)

```js
userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};
```

Adds a **method** to every user object: `await user.comparePassword("secret1")` → `true` or `false`. `bcrypt.compare` reads the salt from the stored hash, hashes the typed password the same way, and compares.

```js
export default mongoose.model("User", userSchema);
```

Creates the **model** named `User`. Mongoose stores its documents in the collection **`users`** (lowercase, plural). The model gives us: `User.create()`, `User.findOne()`, `User.findById()`, `User.find()`, `User.deleteMany()`...

### 5.7 `src/middleware/auth.js`: the guards

A **middleware** is a function `(req, res, next)` that runs before the controller. It can **stop** the request (by answering, e.g. with 401) or **let it continue** (by calling `next()`).

#### `requireAuth`: "is this person logged in?"

```js
export async function requireAuth(req, res, next) {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ message: "Not logged in" });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).select("-password");
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired session" });
  }
}
```

1. Read the `token` cookie (thanks to cookie-parser). No cookie → **401**.
2. `jwt.verify` checks the signature with our secret and the expiry date. If the token was changed, signed with another key, or expired, it **throws an error** → we land in `catch` → **401**. If valid, it returns the **payload** `{ id, iat, exp }`.
3. Load the user by the id from the token. `.select("-password")` = "everything except the password". If the account was deleted since → **401**.
4. Store the user in **`req.user`**, so the controller knows who's asking, then `next()`.

`return res.status(...).json(...)`: `res.status(401)` sets the code, `.json()` sends the answer, and `return` stops the function so nothing else runs.

#### `requireRole`: "does this person have the right role?"

```js
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You are not allowed to do this" });
    }
    next();
  };
}
```

- `...roles` (**rest parameter**): collects all arguments into an array. `requireRole("admin")` → `roles = ["admin"]`; `requireRole("admin", "doctor")` → `["admin", "doctor"]`.
- It **returns a new function** (the actual middleware). This is a "function factory": we call `requireRole("admin")` once when defining the route, and Express calls the returned function on every request. The inner function still "remembers" `roles` (this is called a **closure**).
- Must come **after** `requireAuth`, because it reads `req.user`.
- **401 vs 403:** 401 = "we don't know who you are"; 403 = "we know who you are, and you're not allowed".

### 5.8 `src/controllers/auth.controller.js`: register, login, logout, me

A **controller** does the actual work of a route: read the input, check it, use the model, send the response.

#### Helper `sendToken`

```js
function sendToken(res, user) {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}
```

- `jwt.sign(payload, secret, options)`: creates the token containing the user's id, valid 7 days.
- `res.cookie(name, value, options)`: adds a `Set-Cookie` header to the response:

| Option | Meaning | Protects against |
|---|---|---|
| `httpOnly: true` | JavaScript in the page **cannot read** the cookie | Token theft by malicious scripts (XSS) |
| `secure` | Only sent over HTTPS (on the live site, where `NODE_ENV` is `production`) | Interception on the network |
| `sameSite: "lax"` | Not sent with form posts coming from other websites | Cross-site request forgery (CSRF) |
| `maxAge` | Lifetime in milliseconds: 7 days × 24 h × 60 min × 60 s × 1000 ms | |

Not exported (no `export`): only used inside this file.

#### Helper `publicUser`

```js
function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}
```

Picks only the safe fields, so the **password hash is never sent** to the browser.

#### `register` (POST /api/auth/register)

```js
export async function register(req, res) {
  try {
    const { name, email, password, role } = req.body;
```

**Destructuring**: takes `name`, `email`, `password`, `role` out of `req.body` into four variables (same as `const name = req.body.name;` etc.).

```js
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    if (password.length < 6) { ... 400 ... }
    if (role !== "patient" && role !== "doctor") { ... 400 ... }
```

**Validation**: refuse bad input early with **400**. The role check is a security rule: nobody can register as `admin` by sending `"role": "admin"` themselves.

```js
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered" });
    }
```

`findOne(filter)` returns the first matching document, or `null`. If the email is taken → **409 Conflict**.

```js
    const user = await User.create({ name, email, password, role });
    sendToken(res, user);
    res.status(201).json({ user: publicUser(user) });
```

- `User.create(...)`: builds and **saves** the user. The `pre("save")` hook hashes the password before it reaches the database.
- `{ name, email, password, role }` is a shorthand for `{ name: name, email: email, ... }`.
- The user is logged in straight away (cookie), and we answer **201 Created**.

```js
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
}
```

Anything unexpected (database down...) → log it in the terminal for us, answer **500** to the browser.

#### `login` (POST /api/auth/login)

```js
const user = await User.findOne({ email: email.toLowerCase() });
if (!user || !(await user.comparePassword(password))) {
  return res.status(401).json({ message: "Invalid email or password" });
}
sendToken(res, user);
res.json({ user: publicUser(user) });
```

- `!user ||`: if no user, stop here (the `||` doesn't evaluate the right side, so `comparePassword` isn't called on `null`).
- **The same message** for "unknown email" and "wrong password", so nobody can use the login form to find out which emails have accounts.

#### `logout` (POST /api/auth/logout)

```js
res.clearCookie("token");
res.json({ message: "Logged out" });
```

Tells the browser to delete the cookie. Without the cookie, the next protected request gets 401.

#### `me` (GET /api/auth/me)

```js
res.json({ user: publicUser(req.user) });
```

`requireAuth` already did all the work and put the user in `req.user`. This is how the frontend asks "who am I?" after a page refresh.

### 5.9 `src/controllers/user.controller.js`

```js
export async function listUsers(req, res) {
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json({ users });
}
```

- `User.find()` with no filter = all users.
- `.sort({ createdAt: -1 })`: newest first (`-1` = descending, `1` = ascending).
- `{ users }` = `{ users: users }`.

```js
export async function listDoctors(req, res) {
  const doctors = await User.find({ role: "doctor" }).select("name email").sort({ name: 1 });
  res.json({ doctors });
}
```

- Filter: only doctors.
- `.select("name email")`: only these fields (plus `_id`), the minimum a patient needs to see.
- `.sort({ name: 1 })`: alphabetical.

(Both are wrapped in `try/catch` → 500, like the auth controllers.)

### 5.10 `src/routes/auth.routes.js` and `user.routes.js`

```js
const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", requireAuth, me);

export default router;
```

```js
router.get("/", requireAuth, requireRole("admin"), listUsers);
router.get("/doctors", requireAuth, listDoctors);
```

- `Router()` creates a mini-app that groups related routes. `app.js` mounts it under a prefix.
- `router.post(path, ...functions)`: for a POST on this path, run the functions **left to right**. Each one either answers (and the chain stops) or calls `next()` (and the next one runs).

| Full address | Chain |
|---|---|
| `POST /api/auth/register` | `register` |
| `GET /api/auth/me` | `requireAuth` → `me` |
| `GET /api/users` | `requireAuth` → `requireRole("admin")` → `listUsers` |
| `GET /api/users/doctors` | `requireAuth` → `listDoctors` |

Reading a route file tells you immediately **who can access what**.

### 5.11 `src/seed.js`: demo accounts

```js
const demoUsers = [
  { name: "Admin User", email: "admin@hospital.test", role: "admin" },
  ...
];

await connectDB();

for (const data of demoUsers) {
  const exists = await User.findOne({ email: data.email });
  if (exists) {
    console.log("already exists:", data.email);
  } else {
    await User.create({ ...data, password: "password123" });
    console.log("created:", data.email);
  }
}

await mongoose.disconnect();
```

- A standalone script (run with `npm run seed`), not part of the server.
- `for (const data of demoUsers)`: loop over the array.
- `{ ...data, password: "password123" }`: the **spread** operator copies all fields of `data`, then adds `password`.
- Uses `User.create`, so passwords are hashed by the model.
- Skips existing emails, so it's safe to run several times.
- `mongoose.disconnect()` at the end, otherwise the open connection would keep the script running forever.
- This is the only way to create an **admin** (besides changing a role in the database).

### 5.12 `tests/api.test.js`: automated tests

Not needed by the app, but proves it works. It:
1. sets `MONGO_URI` to a **separate test database** (`agentic_hospital_test`);
2. creates three users, starts the app on a free port (`app.listen(0)`);
3. sends real HTTP requests with `fetch` and checks the answers with `assert.equal(...)`;
4. deletes the test database at the end.

`describe` groups tests, `test` is one test, `before` / `after` run once at the start/end. Run with `npm test`; all 20 pass.

---

# Part 6. The frontend, file by file

### 6.0 How the frontend is organized

```
frontend/
├── package.json
├── vite.config.js        Vite settings (the /api proxy)
├── eslint.config.js      linter rules
├── index.html            the only HTML page
├── public/favicon.svg    the tab icon
└── src/
    ├── main.jsx              starts React
    ├── App.jsx               URL → page
    ├── api.js                talks to the backend
    ├── index.css             all the styles
    ├── context/AuthContext.jsx       remembers the logged-in user
    ├── components/ProtectedRoute.jsx guards pages
    ├── components/Navbar.jsx         top bar of the dashboards
    └── pages/
        ├── LoginPage.jsx, RegisterPage.jsx
        ├── DashboardPage.jsx         sends you to your role's dashboard
        └── AdminDashboard.jsx, DoctorDashboard.jsx, PatientDashboard.jsx
```

- **pages/**: one component per screen (one per URL).
- **components/**: pieces reused by several pages.
- **context/**: data shared by the whole app.

#### Quick React vocabulary

| Term | Meaning |
|---|---|
| **Component** | A function whose name starts with a capital letter and that returns JSX. Used like a tag: `<Navbar />`. |
| **JSX** | HTML-like syntax inside JavaScript. Differences from HTML: `className` instead of `class`, `{ }` to insert JavaScript values, every tag must be closed (`<input />`). |
| **Props** | Inputs given to a component, like attributes: `<ProtectedRoute role="admin">`. Received as the function's parameter: `function ProtectedRoute({ children, role })`. |
| **children** | A special prop: whatever is written *between* the opening and closing tags. |
| **State** | Data a component remembers. When it changes, React redraws the component. Created with `useState`. |
| **Hook** | A React function starting with `use` (`useState`, `useEffect`, `useContext`, `useNavigate`...). Must be called at the top of a component, never inside an `if`. |
| **Render** | When React runs the component function to know what to show. |

### 6.1 `frontend/package.json`

```json
"scripts": {
  "dev": "vite",            // development server on port 5173
  "build": "vite build",    // create the optimized website in dist/
  "lint": "eslint .",       // check the code for mistakes
  "preview": "vite preview" // serve dist/ locally to test the built version
}
```

Dependencies are explained in [Part 3](#32-frontend-libraries-frontendpackagejson--dependencies).

### 6.2 `vite.config.js`

```js
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
```

- `plugins: [react()]`: enables JSX and Fast Refresh.
- `server.proxy`: when the browser asks `http://localhost:5173/api/auth/login`, Vite **forwards** it to `http://localhost:5000/api/auth/login` and sends the answer back.

**Why the proxy matters:** for the browser, the frontend and backend have the **same address** (5173). So:
- the frontend can simply call `/api/...` without writing the backend's address;
- the login cookie belongs to that same address and is sent automatically;
- no **CORS** setup is needed (browsers block requests between different addresses unless the server explicitly allows them).

Online, Vercel serves both on the same address too, so it works the same way.

### 6.3 `eslint.config.js`

```js
export default defineConfig([
  globalIgnores(['dist']),                 // don't check the built files
  {
    files: ['**/*.{js,jsx}'],              // check every .js and .jsx file
    extends: [
      js.configs.recommended,              // standard JavaScript rules
      reactHooks.configs.flat.recommended, // rules for hooks
      reactRefresh.configs.vite,           // rule for Fast Refresh
    ],
    languageOptions: {
      globals: globals.browser,            // window, document, fetch exist
      parserOptions: { ecmaFeatures: { jsx: true } }, // understand JSX
    },
  },
])
```

Only used by `npm run lint` and by VS Code (red/yellow underlines). Doesn't affect the website.

### 6.4 `index.html` and `public/favicon.svg`

```html
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Hospital Appointments</title>
...
<div id="root"></div>
<script type="module" src="/src/main.jsx"></script>
```

- The **only** HTML page of the app. That's why it's called a **single-page application (SPA)**: the browser loads this page once, and React changes what's inside `<div id="root">`.
- `viewport`: makes the page use the phone's real width (needed for the mobile styles).
- `<title>`: the text on the browser tab. `favicon.svg`: the tab icon (files in `public/` are served as they are).
- `<script type="module" src="/src/main.jsx">`: loads our code. (During development Vite converts it on the fly; after `vite build` it points to the built file.)

### 6.5 `src/main.jsx`: start React

```js
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

- `import './index.css'`: loads the styles for the whole app (Vite handles CSS imports).
- `document.getElementById('root')`: finds the empty `<div id="root">` of `index.html`.
- `createRoot(...).render(<App />)`: React draws the `App` component inside it.
- `<StrictMode>`: extra checks **in development only**. One visible effect: effects run **twice** in development, so you see `/api/auth/me` twice in the Network tab. Normal, and it doesn't happen in the built version.

### 6.6 `src/App.jsx`: which page for which URL

```jsx
<AuthProvider>
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
      <Route path="/doctor" element={<ProtectedRoute role="doctor"><DoctorDashboard /></ProtectedRoute>} />
      <Route path="/patient" element={<ProtectedRoute role="patient"><PatientDashboard /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/dashboard" />} />
    </Routes>
  </BrowserRouter>
</AuthProvider>
```

- `<AuthProvider>` around everything: every page can know who is logged in ([6.8](#68-srccontextauthcontextjsx-who-is-logged-in)).
- `<BrowserRouter>`: watches the address bar. Changing page doesn't reload the browser; React just shows another component.
- `<Routes>` picks the **one** `<Route>` whose `path` matches the current URL and shows its `element`.
- Protected pages are wrapped in `<ProtectedRoute>`, with a `role` for the dashboards.
- `path="*"`: matches anything else (like `/` or a typo) → redirect to `/dashboard`.

### 6.7 `src/api.js`: talking to the backend

```js
export async function apiRequest(method, path, body) {
  const response = await fetch("/api" + path, {
    method: method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }
  return data;
}
```

One function used for **every** call to the backend, so the code isn't repeated in each page.

- `fetch(url, options)`: the browser's built-in function to send an HTTP request. The URL is relative (`/api/auth/login`), so it goes to the same address as the page, and the browser **attaches the cookie automatically**.
- `headers`: tells the backend the body is JSON (so `express.json()` reads it).
- `body ? JSON.stringify(body) : undefined`: the **ternary** operator (`condition ? ifTrue : ifFalse`). If there's data, convert it to JSON text; otherwise send no body (GET requests).
- `response.json()`: reads the answer and converts it from JSON to an object.
- `response.ok`: `true` for status 200–299. Otherwise we **throw** an error with the server's message (e.g. "Invalid email or password"). The page catches it and displays it.

Example: `await apiRequest("POST", "/auth/login", { email, password })`.

### 6.8 `src/context/AuthContext.jsx`: who is logged in

**The problem:** many components need the logged-in user (pages, Navbar, ProtectedRoute). Passing it from component to component through props would be tedious. A **context** makes a value available to **every component inside it**.

```jsx
const AuthContext = createContext(null);
```

Creates the context (the "shared box"). `null` is the default value.

```jsx
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
```

- `useState(initialValue)` returns `[currentValue, functionToChangeIt]`.
- `user`: the logged-in user, or `null` if nobody is logged in.
- `loading`: `true` until we know whether someone is logged in. Prevents sending a logged-in user to the login page during the first split-second.

```jsx
  useEffect(() => {
    apiRequest("GET", "/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);
```

- `useEffect(fn, [])`: runs `fn` **once**, right after the app first appears. (The empty array `[]` = "depends on nothing, so never run again".)
- Asks the backend "who am I?". The browser sends the cookie automatically.
  - Valid cookie → `.then` → `setUser(data.user)`: **you stay logged in after a refresh**.
  - No cookie / expired → the backend answers 401, `apiRequest` throws → `.catch` → `user = null`.
  - Either way → `.finally` → `loading = false`.
- `.then / .catch / .finally` is another way to handle a Promise (instead of `await` + `try/catch`).

```jsx
  async function login(email, password) {
    const data = await apiRequest("POST", "/auth/login", { email, password });
    setUser(data.user);
  }
  async function register(name, email, password, role) { ... same idea ... }
  async function logout() {
    await apiRequest("POST", "/auth/logout");
    setUser(null);
  }
```

Each calls the backend, then updates `user`. Because `user` is state, **every component using it redraws automatically** (e.g. ProtectedRoute lets you in).

If `login` fails, `apiRequest` throws, `setUser` is never reached, and the error goes back up to the Login page, which shows it.

```jsx
  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
```

`Provider` puts these five values in the shared box; `{children}` is the rest of the app (everything inside `<AuthProvider>` in `App.jsx`).

```jsx
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
```

- A **custom hook**: any component writes `const { user, logout } = useAuth();` to get the values.
- The comment turns off one ESLint warning: Fast Refresh prefers files that export only components, and `useAuth` isn't one. Harmless here.

### 6.9 `src/components/ProtectedRoute.jsx`: guarding pages

```jsx
export default function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) return <p className="center">Loading...</p>;
  if (!user) return <Navigate to="/login" />;
  if (role && user.role !== role) return <Navigate to="/dashboard" />;
  return children;
}
```

Checks in order:
1. Still asking the backend → show "Loading...".
2. Nobody logged in → redirect to `/login`. (`<Navigate>` changes the URL as soon as it's displayed.)
3. A `role` was required and the user has another one → redirect to `/dashboard` (their own dashboard).
4. Otherwise → show the protected page (`children`).

This only controls **what is shown**. The real protection is the backend (`requireAuth`, `requireRole`): even if someone changed this code in their browser, the server wouldn't give them the data.

### 6.10 `src/components/Navbar.jsx`

```jsx
export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <nav className="navbar">
      <strong>Hospital Appointments</strong>
      <div>
        <span>{user.name} ({user.role})</span>
        <button onClick={handleLogout}>Log out</button>
      </div>
    </nav>
  );
}
```

- `useNavigate()` gives a function to change page from code.
- `onClick={handleLogout}`: when clicked, React calls `handleLogout` (we pass the function itself, without `()`).
- `{user.name}`: curly braces insert a JavaScript value into the JSX.
- Written once, used at the top of all three dashboards.

### 6.11 `src/pages/LoginPage.jsx`

```jsx
const { user, login } = useAuth();
const navigate = useNavigate();

const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [error, setError] = useState("");
const [loading, setLoading] = useState(false);
```

Four pieces of state: what's typed in each field, the error message to show, and whether we're waiting for the server.

```jsx
if (user) return <Navigate to="/dashboard" />;
```

Already logged in → no need for this page.

```jsx
async function handleSubmit(event) {
  event.preventDefault();
  setError("");
  setLoading(true);
  try {
    await login(email, password);
    navigate("/dashboard");
  } catch (err) {
    setError(err.message);
    setLoading(false);
  }
}
```

- `event.preventDefault()`: by default, submitting an HTML form **reloads the page**. We stop that and handle it ourselves.
- Clear the old error, show the button as "Logging in...".
- `login(...)` (from the context) → success → go to `/dashboard`.
- Failure → show the server's message, re-enable the button.

```jsx
<form className="card" onSubmit={handleSubmit}>
  <p className="app-name">CHAS</p>
  <h1>Log in</h1>
  <p className="subtitle">Welcome back! Please enter your details.</p>

  {error && <p className="error">{error}</p>}

  <label>Email</label>
  <input type="email" placeholder="you@example.com"
         value={email} onChange={(e) => setEmail(e.target.value)} required />
  ...
  <button type="submit" disabled={loading}>
    {loading ? "Logging in..." : "Log in"}
  </button>

  <p className="center">No account? <Link to="/register">Register</Link></p>
</form>
```

- `onSubmit={handleSubmit}`: runs when the button is clicked or Enter is pressed.
- `{error && <p>...}`: **conditional rendering**. If `error` is empty (`""`), nothing is shown; if it has text, the red box appears.
- **Controlled input**: `value={email}` (the field shows the state) + `onChange` (every key typed updates the state). `e.target.value` = the field's current text. React's state is always the "source of truth".
- `type="email"` and `required`: the **browser** checks the format and that the field isn't empty before submitting (a convenience; the server checks again).
- `disabled={loading}`: prevents double-clicking while waiting.
- `<Link to="/register">`: like `<a href>`, but changes page without reloading.

### 6.12 `src/pages/RegisterPage.jsx`

Same structure as the login page, with:
- four fields in state: `name`, `email`, `password`, `role` (default `"patient"`);
- `minLength={6}` on the password: the browser refuses shorter passwords;
- a `<select>` for the role, also **controlled** (`value={role}`, `onChange` → `setRole`). It only offers Patient and Doctor (and the backend refuses "admin" anyway);
- calls `register(name, email, password, role)` from the context.

### 6.13 `src/pages/DashboardPage.jsx`

```jsx
const { user } = useAuth();
return <Navigate to={"/" + user.role} />;
```

Shows nothing itself: sends `patient` → `/patient`, `doctor` → `/doctor`, `admin` → `/admin`. Login and register always go to `/dashboard`, and this decides where to land.

### 6.14 The three dashboards

**`PatientDashboard.jsx`**

```jsx
const [doctors, setDoctors] = useState([]);
const [error, setError] = useState("");

useEffect(() => {
  apiRequest("GET", "/users/doctors")
    .then((data) => setDoctors(data.doctors))
    .catch((err) => setError(err.message));
}, []);
```

When the page opens, load the doctors once and store them in state. Then:

```jsx
{doctors.length === 0 && !error && <p className="muted">No doctors yet.</p>}
<ul>
  {doctors.map((d) => (
    <li key={d._id}>{d.name} ({d.email})</li>
  ))}
</ul>
```

- `.map()` turns each doctor into a `<li>`. This is how React displays lists.
- `key={d._id}`: React needs a unique key on each list item to update the list efficiently.

**`DoctorDashboard.jsx`**: no request to the backend. It shows `user.name` and `user.email` from the context, plus a placeholder for appointments.

**`AdminDashboard.jsx`**

```jsx
useEffect(() => {
  apiRequest("GET", "/users").then((data) => setUsers(data.users)).catch(...);
}, []);

const patients = users.filter((u) => u.role === "patient").length;
```

- Loads all users (admins only on the server).
- `.filter(condition)` keeps only matching items; `.length` counts them. These counts are recalculated on every render, so they're always up to date.
- The table uses `.map()` like the patient's list; `new Date(u.createdAt).toLocaleDateString()` formats the date (e.g. `10/27/2026`).
- `<> ... </>` is a **fragment**: groups the Navbar and the page without adding an extra HTML element.

### 6.15 `src/index.css`: styling

All the styling is **plain CSS** in this one file. No Tailwind, no Bootstrap.

**How it connects to the JSX:** `<form className="card">` → the rule `.card { ... }` applies to it.

**Selectors used:**

| Selector | Targets | Example in the file |
|---|---|---|
| `body`, `h1`, `label`, `input`, `button`, `table` | every element of that type | `button { background: #0d9488; }` |
| `.card`, `.error`, `.navbar`... | elements with that `className` | `.error { color: #b91c1c; }` |
| `.card h1`, `.navbar button` | an element **inside** another | `.navbar button` = only the Log out button |
| `input:focus` | an input **while typing in it** | teal border |
| `button:hover` | a button **under the mouse** | darker teal |
| `button:disabled` | a disabled button | grey |
| `@media (max-width: 450px) { ... }` | rules that apply **only on narrow screens** (phones) | smaller card margin |

**Key properties:**

| Property | Meaning |
|---|---|
| `margin` / `padding` | Space **outside** / **inside** the element's border. `margin: 60px auto` = 60px top/bottom, and `auto` left/right **centers** the box. |
| `max-width` | The box can't be wider than this (360px for the login card). |
| `border-radius` | Rounded corners. |
| `box-shadow` | Soft shadow, makes white boxes stand out. |
| `display: flex` | **Flexbox**: arranges children in a row (or a column with `flex-direction: column`). `gap` = space between them; `justify-content: space-between` pushes items to both ends (the navbar); `align-items: center` centers vertically. |
| `flex-wrap: wrap` | Items go to the next line when there's no room (the admin counters on a phone). |
| `color` / `background` | Text color / background color. Colors are written in **hex**: `#0d9488` (teal). `rgba(0,0,0,0.1)` = black at 10% opacity. |
| `border-collapse: collapse` | Table cells share their borders. |

Main colors: teal `#0d9488` (buttons, navbar), darker teal `#0f766e` (hover), background `#f0f4f8`, red `#b91c1c` on `#fee2e2` (errors), grey `#6b7280` (secondary text).

---

# Part 7. Following a request from click to database and back

### 7.1 Registering

| # | Where | What happens |
|---|---|---|
| 1 | `RegisterPage.jsx` | The user fills the form. Each key typed → `onChange` → `setName/setEmail/...`. They click **Register**. |
| 2 | `RegisterPage.jsx` | `handleSubmit` → `preventDefault()` → `register(name, email, password, role)`. |
| 3 | `AuthContext.jsx` | `register` → `apiRequest("POST", "/auth/register", {...})`. |
| 4 | `api.js` | `fetch("/api/auth/register", { method: "POST", body: JSON })`. |
| 5 | Vite (port 5173) | The proxy forwards it to `localhost:5000`. |
| 6 | `app.js` | `express.json()` → `req.body`; `cookieParser()` → `req.cookies`; database middleware → `connectDB()` → `next()`. |
| 7 | `app.js` → `auth.routes.js` | Prefix `/api/auth` + `router.post("/register", register)` → match. |
| 8 | `auth.controller.js` | Validates the fields (400 if bad), checks the email isn't taken (409). |
| 9 | `User.js` | `User.create(...)` → `pre("save")` hook → `bcrypt.hash(password, 10)` → saved in MongoDB. |
| 10 | MongoDB (port 27017) | Stores the document in `agentic_hospital` → `users`. |
| 11 | `auth.controller.js` | `sendToken` → `jwt.sign` → `Set-Cookie: token=...; HttpOnly`. Answers `201 { user }`. |
| 12 | Browser | Stores the cookie. |
| 13 | `api.js` → `AuthContext.jsx` | Response OK → `setUser(data.user)`. |
| 14 | `RegisterPage.jsx` | `navigate("/dashboard")`. |
| 15 | `App.jsx` → `ProtectedRoute` → `DashboardPage` | User exists → redirect to `/patient` (or `/doctor`). |
| 16 | `PatientDashboard.jsx` | `useEffect` → `GET /api/users/doctors` (with the cookie) → `requireAuth` → `listDoctors` → the list appears. |

### 7.2 Logging in with a wrong password

Steps 1–7 as above (with `/login`). Then in `login`: `findOne` finds the user, `comparePassword` returns `false` → `401 { message: "Invalid email or password" }` → `api.js` sees `!response.ok` → throws → `LoginPage`'s `catch` → `setError(...)` → the red box appears.

### 7.3 Refreshing the page

1. The browser reloads; React starts from zero: `user = null`, `loading = true`. `ProtectedRoute` shows "Loading...".
2. `AuthContext`'s `useEffect` → `GET /api/auth/me` **with the cookie**.
3. `requireAuth`: reads the cookie → `jwt.verify` → `findById` → `req.user` → `me` → `{ user }`.
4. `setUser(user)`, `setLoading(false)` → `ProtectedRoute` shows the dashboard.
5. If the token had expired: `jwt.verify` throws → 401 → `.catch` → `user = null` → `ProtectedRoute` → `/login`.

### 7.4 A patient trying to see the admin data

- **In the browser:** typing `/admin` → `<ProtectedRoute role="admin">` sees `user.role === "patient"` → redirect to `/dashboard` → `/patient`.
- **Calling the API directly:** `GET /api/users` → `requireAuth` OK → `requireRole("admin")` → `"patient"` isn't in `["admin"]` → **403**. `listUsers` never runs.

### 7.5 Logging out

`Navbar` → `handleLogout` → `logout()` → `POST /api/auth/logout` → `res.clearCookie("token")` → `setUser(null)` → `navigate("/login")`. The next `GET /api/auth/me` has no cookie → 401.

---

# Part 8. Ports and addresses

| Port | Program | Started by | Address |
|---|---|---|---|
| **5173** | Vite (the frontend) | `npm run dev:web` | http://localhost:5173 (open this to use the app) |
| **5000** | Express (the backend) | `npm run dev:api` | http://localhost:5000 (the API; `/` and `/api/health` say it's running) |
| **27017** | MongoDB (in Docker) | `npm run db:up` | `mongodb://127.0.0.1:27017` (for the backend and Compass, not for the browser) |

- 5173 is Vite's default port; 27017 is MongoDB's default port; 5000 is our choice (set by `PORT` in `.env`).
- Only **one program can use a port** at a time. "`EADDRINUSE`" means something (often an old backend you forgot to stop) is already on that port.
- `localhost` and `127.0.0.1` both mean "this computer".
- **Online (Vercel):** one address for everything, e.g. `https://your-app.vercel.app` (frontend) and `https://your-app.vercel.app/api/...` (backend). The database is on MongoDB Atlas.

**The normal way a request travels locally:**

```
Browser ──► localhost:5173 (Vite) ──proxy /api──► localhost:5000 (Express) ──► localhost:27017 (MongoDB)
```

---

# Part 9. Glossary

| Term | Meaning |
|---|---|
| **API** | The list of addresses the backend offers and what they do. |
| **async / await** | Write code that waits for slow operations (database, network) without blocking. |
| **bcrypt** | Password hashing algorithm. |
| **Build** | Converting the source code into optimized files for the live website (`frontend/dist`). |
| **Component** | A React function that returns what to display. |
| **Context** | React's way to share data with all components. |
| **Controller** | Backend function that does the work of one route. |
| **Cookie** | Small text the browser stores and sends back automatically. |
| **CORS** | Browser rule blocking requests between different addresses. Avoided thanks to the proxy. |
| **Destructuring** | `const { a, b } = obj;` takes properties out of an object. |
| **Document / Collection** | A MongoDB record (one user) / a group of documents (`users`). |
| **Endpoint / Route** | One address + method of the API (e.g. `POST /api/auth/login`). |
| **Environment variable** | A setting outside the code (`process.env.X`), from `.env` or Vercel. |
| **Express** | Node.js web framework for the backend. |
| **Hash** | One-way transformation of a password. |
| **Hook** | React function starting with `use`; or Mongoose code running before/after an action. |
| **HTTP** | The protocol browsers and servers use to talk. |
| **JSON** | Text format for data exchange. |
| **JSX** | HTML-like syntax in React files. |
| **JWT** | Signed token that proves who you are. |
| **Lint / linter** | Tool that reads code and reports likely mistakes (ESLint). |
| **Middleware** | Function that runs before the controller and can stop or continue the request. |
| **Model / Schema** | The shape and rules of one kind of data (User). |
| **Module** | One JavaScript file with `import` / `export`. |
| **Mongoose** | Library to use MongoDB with schemas. |
| **node_modules** | Folder of downloaded packages. |
| **npm** | Node's package manager and script runner. |
| **ObjectId** | MongoDB's unique id type (`_id`). |
| **Port** | Numbered "door" a program listens on. |
| **Promise** | A value that will arrive later. |
| **Props / State** | A component's inputs / its own remembered data. |
| **Proxy** | Something that forwards requests (Vite → backend). |
| **REST** | API style: URLs name things, methods say what to do. |
| **Seed** | Fill the database with initial data. |
| **Serverless function** | Code a host (Vercel) runs only when a request arrives. |
| **SPA** | Single-page application: one HTML page, React changes its content. |
| **Status code** | Number in a response saying how it went (200, 401...). |
| **Vite** | Frontend development server and build tool. |
| **Volume (Docker)** | Storage that survives the container. |

---

# Part 10. Test yourself

Try to answer before reading the answer.

1. **What's the difference between the frontend and the backend? Why must security checks be in the backend?**
   The frontend runs in the user's browser and can be modified by anyone; the backend runs on our server and can't. So password checks, token checks and role checks must happen in the backend.

2. **What happens when you run `npm run install:all`?**
   npm runs `npm install` inside `backend` and `frontend`: it reads each `package.json` and downloads the packages into each `node_modules` folder.

3. **Why is `node_modules` not in git, but `package-lock.json` is?**
   `node_modules` is huge and can be recreated; `package-lock.json` records exact versions so everyone installs the same ones.

4. **What does `express.json()` do, and what breaks without it?**
   It reads JSON request bodies into `req.body`. Without it, `req.body` is `undefined` and register/login can't read the email or password.

5. **In which order do these run for `GET /api/users`, and what does each do?**
   `requireAuth` (logged in? → `req.user`), `requireRole("admin")` (admin? else 403), `listUsers` (send all users without passwords).

6. **Why does `requireRole` return a function?**
   Because we need to give it the allowed roles when defining the route (`requireRole("admin")`), and Express needs a `(req, res, next)` function to call on each request. The returned function remembers `roles` (closure).

7. **Where and how is the password hashed? Why `function` and not `() =>` in the hook?**
   In `User.js`, in the `pre("save")` hook, with `bcrypt.hash(password, 10)`. The hook uses `this` (the user being saved), and arrow functions don't have their own `this`.

8. **Why do "unknown email" and "wrong password" return the same message?**
   So nobody can use the login form to discover which emails have accounts.

9. **What is in the JWT, where is it stored, and why `httpOnly`?**
   The user's id and an expiry date, signed with `JWT_SECRET`. It's stored in a cookie named `token`. `httpOnly` means JavaScript can't read it, so a malicious script can't steal it.

10. **What's the difference between 401 and 403?**
    401: not logged in (we don't know who you are). 403: logged in, but not allowed.

11. **Why do you stay logged in after refreshing?**
    On start, `AuthContext` calls `GET /api/auth/me`; the browser sends the cookie; if the token is valid, the backend returns the user and React stores it.

12. **What does the Vite proxy do, and why is it useful?**
    It forwards `/api/...` requests from port 5173 to the backend on 5000. The browser sees one address, so the cookie works and no CORS setup is needed.

13. **What is a controlled input?**
    An input whose value comes from React state (`value={email}`) and updates the state on every change (`onChange`).

14. **What does `useEffect(() => {...}, [])` do?**
    Runs the code once, after the component first appears (used to load data from the backend).

15. **Why is there both `server.js` and `app.js`?**
    `app.js` builds the app; `server.js` starts it on our computer. Vercel and the tests use `app.js` without `server.js`.

16. **What are ports 5173, 5000 and 27017?**
    Vite (frontend), Express (backend), MongoDB (database).

17. **How do you create an admin, and why can't you register as one?**
    Run `npm run seed` (creates `admin@hospital.test`) or change a user's role to `admin` in the database. Registration refuses it so nobody can give themselves full rights.

18. **Why did a user added directly in Compass fail to log in?**
    Compass skips the Mongoose model, so the `pre("save")` hook didn't hash the password. At login, `bcrypt.compare` can't match a plain-text value.

19. **What does Docker give us here?**
    MongoDB running in a container with one command, the same version for everyone, and data kept in a volume.

20. **What happens to a request for `/api/users` when the user is a patient, step by step?**
    `app.js` middleware → `/api/users` router → `requireAuth` (finds the patient) → `requireRole("admin")` → "patient" not allowed → `403 { message: "You are not allowed to do this" }`.

---

# Part 11. The full system: appointments, assistant, dashboards

This part covers everything added on top of the authentication core. The same patterns apply: **models** describe data, **controllers** do the work, **routes** connect URLs to controllers and choose the guards (`requireAuth`, `requireRole`).

## 11.1 New backend files

```
backend/src/
├── config/constants.js              SPECIALTIES, TIME_SLOTS, STATUSES
├── models/Appointment.js            the Appointment model
├── services/assistant.js            suggestSpecialty(): the assistant's logic
├── controllers/appointment.controller.js   list, slots, book, change status
├── controllers/assistant.controller.js     triage
├── routes/appointment.routes.js     /api/appointments/...
└── routes/assistant.routes.js       /api/assistant/...
```

### `config/constants.js`: values shared by several files

```js
export const SPECIALTIES = ["General Medicine", "Cardiology", ...];

export const TIME_SLOTS = [];
for (let hour = 9; hour < 17; hour++) {
  const h = String(hour).padStart(2, "0");
  TIME_SLOTS.push(`${h}:00`, `${h}:30`);
}

export const STATUSES = ["pending", "confirmed", "completed", "cancelled"];
```

- Written once, imported by the models, the controllers and the tests, so a specialty or time can never be spelled differently in two places.
- The loop builds `["09:00", "09:30", ..., "16:30"]`. `padStart(2, "0")` turns `9` into `"09"`.

### `models/User.js`: one new field

```js
specialty: { type: String, enum: SPECIALTIES }, // only for doctors
```

`enum` refuses anything not in the list. Patients and admins simply don't have this field. `trim: true` was also added to `name` and `email` (removes spaces typed by mistake at the start or end).

### `models/Appointment.js`

```js
patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
doctor:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
date:    { type: String, required: true },                  // "YYYY-MM-DD"
time:    { type: String, required: true, enum: TIME_SLOTS }, // "HH:MM"
reason:  { type: String, required: true, trim: true, maxlength: 500 },
status:  { type: String, enum: STATUSES, default: "pending" },
notes:   { type: String, trim: true, default: "" },          // written by the doctor
```

- `patient` and `doctor` store the **id** of a user, not a copy of the user. `ref: "User"` tells Mongoose which model the id belongs to, so `.populate("doctor", "name email specialty")` can replace the id with those fields of the real user when reading. This is how MongoDB documents are **linked** (like a foreign key in SQL).
- The date is stored as text `"2026-11-12"`: this format sorts correctly as text, and comparing `date < today()` works with simple string comparison.

### `services/assistant.js`: the booking assistant's brain

```js
const KEYWORDS = {
  Cardiology: ["chest", "heart", "palpitation", ...],
  Dermatology: ["skin", "rash", "acne", ...],
  ...
};
const URGENT_WORDS = ["severe chest pain", "difficulty breathing", "unconscious", ...];

export function suggestSpecialty(text) {
  const message = text.toLowerCase();
  let bestSpecialty = "General Medicine";
  let bestScore = 0;
  for (const [specialty, words] of Object.entries(KEYWORDS)) {
    const score = words.filter((word) => message.includes(word)).length;
    if (score > bestScore) { bestSpecialty = specialty; bestScore = score; }
  }
  const urgent = URGENT_WORDS.some((word) => message.includes(word));
  ...
  return { specialty: bestSpecialty, urgent, reply };
}
```

- **Rule-based**: for each specialty, count how many of its keywords appear in the patient's text. The specialty with the highest score wins. No match → General Medicine (the right first step).
- `Object.entries(obj)` gives `[key, value]` pairs to loop over. `.filter(...).length` counts matches. `.some(...)` is `true` if at least one urgent word appears.
- It's in a **service** (not a controller) because it's pure logic with no request or database: easy to test, and easy to **replace with an AI model later** without touching the rest of the app.
- It only gives **orientation**, never a diagnosis; the interface says so and tells the patient to call emergency services when `urgent` is true.

### `controllers/assistant.controller.js`: `triage`

1. Refuse an empty message (400).
2. `suggestSpecialty(message)`.
3. Find the doctors of that specialty. If there are none yet, return every doctor so the patient can still book.
4. Answer `{ specialty, urgent, reply, doctors }`.

`{ ...result, doctors }` copies the fields of `result` and adds `doctors` (spread syntax).

### `controllers/appointment.controller.js`

**`listAppointments`**: one endpoint, three behaviors:

```js
const filter = {};
if (req.user.role === "patient") filter.patient = req.user._id;
if (req.user.role === "doctor") filter.doctor = req.user._id;
// admin: empty filter = everything
const appointments = await withPeople(Appointment.find(filter)).sort({ date: 1, time: 1 });
```

The filter is built from **who is asking** (`req.user`, set by `requireAuth`), never from what the browser sends, so nobody can ask for someone else's appointments. `withPeople()` adds the two `.populate()` calls.

**`getSlots`** (`GET /api/appointments/slots?doctor=...&date=...`):

```js
const booked = await Appointment.find({ doctor, date, status: { $in: ACTIVE } });
const takenTimes = booked.map((a) => a.time);
const slots = TIME_SLOTS.map((time) => ({ time, available: !takenTimes.includes(time) }));
```

- `req.query` holds the values after `?` in the URL.
- `{ $in: ACTIVE }` is a MongoDB operator: "status is one of `pending`, `confirmed`". Cancelled or completed appointments don't block a slot.
- Every time of the day is returned, marked available or not, so the interface can grey out taken ones.

**`createAppointment`** (patients only; the route uses `requireRole("patient")`), checks in order:

| Check | Answer if it fails |
|---|---|
| All four fields present | 400 |
| Date format valid and not in the past (`date < today()`) | 400 |
| Time is one of `TIME_SLOTS` | 400 |
| `doctorId` is a valid id (`mongoose.isValidObjectId`) | 400 |
| The doctor exists and really is a doctor | 404 |
| The doctor isn't already booked at that time | 409 |
| The patient doesn't already have an appointment at that time | 409 |

Then `Appointment.create(...)`, reload it with `withPeople`, answer **201**.

**`updateStatus`** (`PATCH /api/appointments/:id/status`): the rules of who may do what:

```js
const ALLOWED = {
  patient: ["cancelled"],
  doctor: ["confirmed", "completed", "cancelled"],
  admin: ["cancelled"],
};
```

1. `req.params.id` is the `:id` part of the URL.
2. Patients and doctors may only touch **their own** appointment (403 otherwise). `appointment.patient.toString()` converts the ObjectId to text to compare with the user's id.
3. The new status must be in `ALLOWED[role]` (403).
4. A completed or cancelled appointment is **closed** (400).
5. Only a confirmed appointment can be completed (400).
6. A doctor can add `notes`. Then `appointment.save()`.

### `controllers/user.controller.js`: new functions

- **`listSpecialties`**: returns `SPECIALTIES` (used by the register form).
- **`listDoctors`**: now accepts `?specialty=` to filter.
- **`createUser`** (admin): same checks as register, but any role is allowed, including admin. This is the safe way to create administrators.
- **`deleteUser`** (admin): refuses to delete yourself (400), deletes the user (`findByIdAndDelete`), then `Appointment.deleteMany({ $or: [{ patient: id }, { doctor: id }] })`, so no appointment points to a user that no longer exists. `$or` = "matches either condition".

### Routes and `app.js`

```js
// appointment.routes.js
router.get("/", requireAuth, listAppointments);
router.get("/slots", requireAuth, getSlots);
router.post("/", requireAuth, requireRole("patient"), createAppointment);
router.patch("/:id/status", requireAuth, updateStatus);

// user.routes.js (new lines)
router.post("/", requireAuth, requireRole("admin"), createUser);
router.delete("/:id", requireAuth, requireRole("admin"), deleteUser);

// app.js (new lines)
app.use("/api/appointments", appointmentRoutes);
app.use("/api/assistant", assistantRoutes);
app.get("/api/specialties", listSpecialties);
```

`router.patch` and `router.delete` handle the HTTP methods PATCH (change part of something) and DELETE (remove it).

### `seed.js`

Creates 1 admin, 6 doctors (one per specialty listed), 2 patients and, only if there are none yet, 5 appointments relative to today (`inDays(1)` = tomorrow, `inDays(-7)` = a week ago, already completed with notes), so every dashboard has realistic content.

### Tests

`tests/api.test.js` now has 42 tests. The new ones cover specialties, doctor registration with a specialty, the assistant (Cardiology for heart symptoms, emergency detection), booking (201), taken slot (409), past date (400), a doctor trying to book (403), each role's view of the list, a patient trying to confirm (403), another doctor (403), confirm → complete with notes, a closed appointment (400), cancelling frees the slot, and admin user management.

## 11.2 New frontend files

```
frontend/src/
├── utils.js                         formatDate, today, initials, greeting, isUpcoming
├── components/
│   ├── DashboardLayout.jsx          sidebar + top bar + <Outlet />
│   ├── AuthLayout.jsx               shared layout of login and register
│   ├── AppointmentActions.jsx       Confirm / Complete / Cancel buttons
│   ├── Icon.jsx, Logo.jsx, StatusBadge.jsx
│   └── ProtectedRoute.jsx           now takes a list of roles
└── pages/
    ├── LandingPage.jsx, NotFoundPage.jsx
    └── dashboard/
        ├── Overview.jsx             picks the overview of the user's role
        ├── PatientOverview.jsx, DoctorOverview.jsx, AdminOverview.jsx
        ├── BookAppointment.jsx      the booking assistant chat
        ├── Appointments.jsx         one page for all roles
        ├── Doctors.jsx              directory
        └── Users.jsx                admin user management
```

### Nested routes and `<Outlet />` (`App.jsx`, `DashboardLayout.jsx`)

```jsx
<Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
  <Route index element={<Overview />} />
  <Route path="appointments" element={<Appointments />} />
  <Route path="book" element={<ProtectedRoute roles={["patient"]}><BookAppointment /></ProtectedRoute>} />
  ...
</Route>
```

- Routes **inside** another route are **nested**: `/dashboard/appointments` shows `DashboardLayout` **and**, inside it, `Appointments`.
- `DashboardLayout` contains `<Outlet />`: the spot where the child page appears. The sidebar is therefore written once for every dashboard page.
- `index` = the page shown at exactly `/dashboard`.
- `ProtectedRoute roles={["patient"]}`: only patients can open the booking page; others are sent to `/dashboard`.

**The sidebar** (`DashboardLayout.jsx`): a `MENU` object lists the links of each role; `MENU[user.role]` picks the right list. `NavLink` is like `Link` but adds the class `active` to the link of the current page (that's how the current page is highlighted). `useLocation()` gives the current URL, used to find the page title for the top bar.

### `utils.js`

| Function | Example |
|---|---|
| `formatDate("2026-11-12")` | `"Thu, 12 Nov 2026"` (uses `toLocaleDateString`) |
| `today()` | `"2026-11-10"` |
| `initials("Dr. Amina Okafor")` | `"AO"` (for the round avatars) |
| `greeting()` | `"Good morning"`, `"Good afternoon"` or `"Good evening"` |
| `isUpcoming(appointment)` | `true` if pending or confirmed and not in the past |

### Overview pages

All three follow the same pattern: load data once with `useEffect`, keep it in state (`null` while loading), then **compute** the numbers from the list with `.filter(...).length`. Example from `DoctorOverview.jsx`:

```js
const todays = appointments.filter((a) => a.date === today() && a.status !== "cancelled");
const requests = appointments.filter((a) => a.status === "pending" && a.date >= today());
```

`AdminOverview.jsx` loads two things at once with `Promise.all([...])`, which waits until both requests have answered. The status bars are plain `<div>`s whose `width` is the percentage of appointments with that status.

### `AppointmentActions.jsx`: shared buttons

Shows only the buttons the role may use (Confirm for a doctor on a pending appointment, Complete on a confirmed one, Cancel/Decline), asks for confirmation with `window.confirm`, asks the doctor for notes with `window.prompt`, then sends `PATCH /api/appointments/:id/status` and calls `onUpdated(updatedAppointment)` so the page replaces that row:

```js
setAppointments(appointments.map((a) => (a._id === updated._id ? updated : a)));
```

(`.map` returns a new list where only the matching appointment is replaced.)

### `BookAppointment.jsx`: the booking assistant chat

The conversation is a **step machine**. The variable `step` says where we are, and the buttons shown under the last message depend on it:

| `step` | What the patient does | What happens |
|---|---|---|
| `symptoms` | Types a description and clicks Send | `POST /api/assistant/triage` → bot reply (+ emergency warning if `urgent`) → doctors shown as buttons |
| `doctor` | Clicks a doctor | Bot asks for a date |
| `date` | Picks a date | `GET /api/appointments/slots` → free times shown (taken ones greyed out), or "choose another date" |
| `time` | Clicks a time | Bot shows a summary |
| `confirm` | Clicks Confirm | `POST /api/appointments` → "Your appointment is booked" |
| `done` | | Links to "My appointments" or "Book another" |

- `messages` is a list of `{ from: "bot" | "user", text }`, drawn as bubbles with `.map`. `say(...)` adds messages with `setMessages((previous) => [...previous, ...newMessages])` (the function form uses the latest list).
- `useRef` + `scrollIntoView` scrolls to the newest message.
- `useSearchParams()` reads `?doctor=<id>` when the patient clicked "Book appointment" on the doctor directory: that doctor is pre-selected and the assistant skips the specialty suggestion.
- If someone else books the same slot a moment before, the server answers 409; the error is shown and the patient goes back to the date step.
- The "Your booking" panel on the right simply displays the current state (`reason`, `specialty`, `doctor`, `date`, `time`).

### `Appointments.jsx`, `Doctors.jsx`, `Users.jsx`

- **Appointments:** one page for every role. Tabs filter the list (`upcoming`, `pending`, ...). Columns depend on the role (`showPatient`, `showDoctor`), and `AppointmentActions` gives each row its buttons.
- **Doctors:** a search box and a specialty `<select>` filter the list in the browser with `.filter`. Patients get a "Book appointment" link to `/dashboard/book?doctor=<id>`.
- **Users:** tabs and search to filter, a form (shown with `showForm`) to create a user (`POST /api/users`), and Delete buttons (`DELETE /api/users/:id`), hidden on your own row. `updateForm(field, value)` uses `{ ...form, [field]: value }`: copy the form object and change one field (`[field]` uses the variable's value as the property name).

### `LandingPage.jsx`, `AuthLayout.jsx`, `Icon.jsx`

- The landing page's content (features, steps, roles, specialties) is stored in arrays at the top of the file and drawn with `.map`, so changing a text doesn't require touching the layout. Links to sections use normal anchors (`href="#features"` scrolls to `id="features"`).
- If you're already logged in, the header shows "Open dashboard" instead of Log in / Get started.
- **The hero photo** is imported like code: `import heroDoctor from "../assets/hero-doctor.jpg"`. Vite copies the image into the build and gives back its URL, used in `<img src={heroDoctor} />`. The two small cards over it are positioned with `position: absolute` inside the `.hero-visual` box (which is `position: relative`).
- **The chatbot demo section** (`id="chatbot"`) is a sample conversation stored in the `DEMO_CHAT` array: each item has `from` ("bot" or "user"), `text`, and optionally `options` (buttons, with `selected` or `disabled`) or `summary` (rows of the booking summary). The JSX loops over it with `.map` and draws a bot bubble (with the round avatar) or a patient bubble. It's only a picture of the real chat: nothing is sent to the server.
- `Icon.jsx` draws simple line icons with SVG paths (`<Icon name="calendar" />`), so no icon library is needed.

### Styling (`index.css`)

Still plain CSS, now organized in 11 numbered sections. New ideas used:

| Idea | Example |
|---|---|
| **CSS variables** | `:root { --primary: #0284c7; }` then `color: var(--primary)`: each color is defined once. Changing the whole color scheme (for example from teal to sky blue) only means changing these few lines |
| **Grid layout** | `display: grid; grid-template-columns: repeat(4, 1fr)`: four equal columns (stat cards, features) |
| **Sticky** | `position: sticky; top: 0`: the landing page header and the sidebar stay visible when scrolling |
| **Responsive** | `@media (max-width: 900px)`: the sidebar becomes a bar at the top, grids become one column |
| **No gradients** | Every background is a single solid color |

**Color scheme (white and sky blue):** `--primary: #0284c7` (buttons, links, active menu item), `--primary-hover: #0369a1` (darker, on hover), `--primary-light: #e0f2fe` and `--primary-lighter: #f0f9ff` (light sky backgrounds: icons, selected items, footer), white cards on a light grey page (`#f5f7fa`). The buttons use a slightly deep sky blue so white text on them stays easy to read.

## 11.3 Test yourself (full system)

1. **Why is the patient's id taken from `req.user` and not from the request body when booking?**
   So nobody can book in someone else's name: the id comes from the verified login token.

2. **What prevents two patients from booking the same doctor at the same time?**
   `createAppointment` looks for an active appointment with the same doctor, date and time and answers 409 if one exists. `getSlots` also marks that time as unavailable.

3. **What does `.populate("doctor", "name email specialty")` do?**
   Replaces the doctor's id stored in the appointment with those three fields of the real user document.

4. **Why is the assistant in `services/` and not in the controller?**
   It's pure logic with no request or database. Keeping it separate makes it easy to test and to replace with an AI model later.

5. **Can a doctor confirm another doctor's appointment?**
   No: `updateStatus` compares `appointment.doctor` with `req.user._id` and answers 403.

6. **What is `<Outlet />`?**
   The place in `DashboardLayout` where the nested page for the current URL is shown.

7. **How does the booking chat know which buttons to show?**
   From the `step` state (`symptoms`, `doctor`, `date`, `time`, `confirm`, `done`).

---

# Part 12. Security, and the chatbot switch

## 12.1 The chatbot is turned off in the dashboard (for now)

The chatbot is still under development, so it's switched off in the patient dashboard with one setting:

```js
// frontend/src/config.js
export const CHATBOT_ENABLED = false;
```

`BookAppointment.jsx` now starts with:

```jsx
export default function BookAppointment() {
  return CHATBOT_ENABLED ? <ChatbotBooking /> : <ChatbotUnderDevelopment />;
}
```

- `ChatbotUnderDevelopment` is the "The CHAS chatbot is coming soon" card.
- `ChatbotBooking` is the full chat from Part 11, unchanged. Setting the switch to `true` brings it back.
- The doctor directory reads the same switch: when it's off, the "Book appointment" button becomes a disabled "Online booking coming soon" button.
- The backend endpoints (`/api/assistant/triage`, `/api/appointments`) still exist and are still tested, so the feature is ready when the switch is turned on.

Why a wrapper component instead of `if (!CHATBOT_ENABLED) return ...` inside the chat? React's **rules of hooks**: hooks (`useState`, `useEffect`...) must always run in the same order, so a component can't return early *before* its hooks. Choosing between two separate components avoids that.

## 12.2 Why were my credentials already in the login form?

The app never stores your email or password in the browser. The only things stored are the bcrypt hash (in the database) and the login token (in an httpOnly cookie, unreadable by JavaScript). What filled the form was the **browser's password manager** (Edge or Chrome "Save password?").

The fix uses the HTML **`autocomplete` attribute**, which tells the browser what it may fill in:

```jsx
<form onSubmit={handleSubmit} autoComplete="off">
  <input id="email" type="email" autoComplete="off" ... />
  <input id="password" type="password" autoComplete="new-password" ... />
```

- `autoComplete="off"` (written `autocomplete` in plain HTML): "don't fill in or remember this field".
- On password fields, many browsers ignore `"off"` for login forms, so we use `"new-password"`: the browser then treats the field as a new password being created and doesn't fill in a saved one.
- After a failed login or registration, `setPassword("")` empties the password field.
- After logging out, the Login page starts with empty state (`useState("")`), so nothing from the previous user remains.

If the browser had already saved the password before this change, remove it in the browser's settings (Settings → Passwords).

## 12.3 Server-side protections added

| File | What it does |
|---|---|
| `config/validation.js` | `isValidEmail()` and `passwordProblem()`: email format, and passwords of at least 8 characters with a letter and a number. Used by register and by the admin's "add user" |
| `middleware/rateLimit.js` | `authLimiter` (package `express-rate-limit`): at most 10 login or register attempts per 15 minutes per address, then answers **429 Too Many Requests**. Stops password guessing |
| `app.js` | `helmet()` adds security headers to every answer; `express.json({ limit: "10kb" })` refuses huge bodies; `Cache-Control: no-store` on `/api` stops browsers and proxies from keeping copies of personal data; `trust proxy` lets the limiter see the real visitor address behind Vercel |
| `auth.controller.js` | Login refuses anything that isn't plain text (a **NoSQL injection** sends `{ "$ne": "" }` instead of an email, hoping the database reads it as "any email"); the session now lasts **1 day** instead of 7 |
| `vercel.json` | The same security headers for the website, plus a **Content Security Policy**: scripts only from our own site, fonts only from Google Fonts, the site can't be shown inside another site's frame |

### The security headers, one by one

| Header | Meaning |
|---|---|
| `Content-Security-Policy` | Lists where scripts, styles, fonts and images may come from. A script injected from elsewhere won't run |
| `Strict-Transport-Security` | "Always use HTTPS for this site" |
| `X-Content-Type-Options: nosniff` | The browser must trust the declared file type (can't treat a text file as a script) |
| `X-Frame-Options` | The site can't be embedded in another site's frame (prevents "clickjacking") |
| `Referrer-Policy` | Doesn't leak full page addresses to other sites |
| `Permissions-Policy` | The site never asks for the camera, microphone or location |

### Test yourself

1. **Where did the pre-filled credentials come from, and what technology prevents it?** The browser's password manager. The HTML `autocomplete` attribute (`"off"` and `"new-password"`).
2. **What happens at the 11th wrong login in 15 minutes?** `express-rate-limit` answers 429 "Too many attempts".
3. **What is NoSQL injection and how is it blocked?** Sending a database operator (like `{ "$ne": "" }`) instead of a value. The login controller only accepts strings.
4. **How do you turn the chatbot back on?** Set `CHATBOT_ENABLED = true` in `frontend/src/config.js`.
