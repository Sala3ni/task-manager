# Team Task Manager

Full-stack app for team projects and tasks: **React (Vite)** + **Node (Express)** + **PostgreSQL (Prisma)**. JWT authentication, project roles (Admin / Member), task assignment, and a per-project dashboard.

## Features (assignment coverage)

| Requirement | Implementation |
|-------------|------------------|
| Signup / login | `POST /api/auth/register`, `POST /api/auth/login` — password hashing (bcrypt), **JWT** bearer tokens |
| Projects | Create project (creator = **Admin**), list projects you belong to |
| Members | Admin **adds** (by email) / **removes** members |
| Tasks | Title, description, due date, priority, assignee, status: **To Do / In Progress / Done** |
| Dashboard | Total tasks, counts by status, tasks per assignee, overdue (not done, past due) |
| Roles | **Admin**: manage members and all tasks. **Member**: only tasks **assigned to them**; may update **status** only |

## Repo layout

- `backend/` — Express REST API, Prisma schema, serves API + static frontend in production
- `frontend/` — React SPA
- `scripts/build.mjs` — copies `frontend/dist` → `backend/public` after Vite build

## Local setup

### Prerequisites

- Node.js 20+
- PostgreSQL (local, **Neon**, Railway Postgres, etc.)

### 1. Database

Create a database and get a connection string, e.g.:

`postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require` (Neon / cloud Postgres often require SSL.)

### 2. Environment

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

- `DATABASE_URL` — your PostgreSQL URL (`sslmode=require` for Neon; avoid extra params that break Node clients)
- `JWT_SECRET` — at least **16 characters** (random string)

### 3. Install and migrate

```bash
npm run install:all
cd backend
npx prisma db push
```

### 4. Run (development)

Two terminals:

```bash
npm run dev:api
```

```bash
npm run dev:web
```

- API: `http://localhost:4000` (health: `GET /api/health`)
- Frontend: `http://localhost:5173` (Vite proxies `/api` to port 4000)

### 5. Production build (local)

From repo root:

```bash
npm run install:all
npm run build
npm run start
```

Open `http://localhost:4000` — API and SPA are served together.

---

## Deploy on Railway (mandatory for submission)

Repo files used for deploy:

| File | Purpose |
|------|---------|
| `railway.toml` | **Dockerfile** builder, `watchPatterns`, health check on **`GET /api/health`** (120s timeout) |
| `Dockerfile` | Installs `backend` + `frontend` deps, runs root **`npm run build`**, then starts **`npx prisma db push && node dist/index.js`** from `backend/` |
| `nixpacks.toml` | Only if you switch the service builder from Docker to **Nixpacks** in Railway settings |

### A. Push code to GitHub

```bash
git init
git add .
git commit -m "Team task manager"
# Create an empty repo on GitHub, then:
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

### B. New Railway project from GitHub

1. Go to [railway.app](https://railway.app) → **New Project** → **GitHub** → authorize → select this repository.
2. Railway creates a **service** that builds from the **repo root**. Confirm in **Settings** that **Root Directory** is empty (or `.`) so `Dockerfile` at the root is used.
3. Open **Deploy / Build logs**: you should see a Docker build (`Dockerfile`), then `npm run build` (Vite + copy to `backend/public` + `tsc`).

### C. PostgreSQL (pick one)

**Option 1 — Railway Postgres (easiest wiring)**

1. In the same project: **+ New** → **Database** → **PostgreSQL**.
2. On your **app** service → **Variables** → **Add variable reference** → choose the Postgres service → **`DATABASE_URL`**. Railway injects the URL automatically when the DB exists.

**Option 2 — Neon / external Postgres**

1. Copy the connection string from the provider (use **pooled** host if Neon offers it).
2. On the **app** service → **Variables** → add **`DATABASE_URL`** manually (same format as local `backend/.env`; prefer `?sslmode=require` and avoid uncommon query params if the app fails to connect).

### D. Required variables (app service)

Open the **web/API** service (the one running the container) → **Variables**:

| Variable | Required | Notes |
|----------|----------|--------|
| `DATABASE_URL` | Yes | Reference from Railway Postgres, or paste Neon URL |
| `JWT_SECRET` | Yes | **≥ 16 characters** (e.g. `openssl rand -hex 32` on your machine) |
| `NODE_ENV` | Recommended | `production` |
| `PORT` | No | **Leave unset** — Railway sets `PORT`; the server binds to it |

First successful start runs **`prisma db push`** against `DATABASE_URL`, creating tables. Redeploys repeat `db push` (fine for coursework; production apps often use migrations).

### E. Public URL and checks

1. **App service** → **Settings** → **Networking** → **Generate domain** (HTTPS).
2. Open the URL → landing / login page should load (SPA + API same origin).
3. **`GET /api/health`** — expect JSON like `{"ok":true,"service":"team-task-manager-api"}` (used by Railway health checks).

### F. Troubleshooting

| Symptom | What to check |
|--------|----------------|
| Build fails “Dockerfile not found” | Root directory must be repo root; `Dockerfile` lives next to `package.json`. |
| Build fails on `tsc` / `vite` | Logs show missing files → ensure `backend/`, `frontend/`, `scripts/build.mjs` are committed. |
| Crash: JWT / secret | Set **`JWT_SECRET`** (16+ chars) on the **same** service that runs the container. |
| Crash: DB connection | **`DATABASE_URL`** on app service; Postgres reachable (reference variable name correct); Neon not paused. |
| 502 / deploy unhealthy | Wait for **`db push`** + listen on **`PORT`** (already in code). Logs tab shows listener message. Increase health timeout if DB is slow (`railway.toml` already uses 120s). |

### G. CORS

Single Railway URL serves both static UI and `/api/*`, so **same origin** — no CORS setup needed. If you ever split frontend/API domains, set **`CORS_ORIGIN`** (comma-separated origins) on the API.

---

## API overview

- `POST /api/auth/register` — `{ name, email, password }`
- `POST /api/auth/login` — `{ email, password }`
- `GET /api/auth/me` — Bearer token
- `GET|POST /api/projects` — list / create
- `GET|PATCH|DELETE /api/projects/:id`
- `POST /api/projects/:id/members` — `{ email }` (admin)
- `DELETE /api/projects/:id/members/:userId` (admin)
- `GET /api/projects/:id/dashboard`
- `GET|POST /api/projects/:id/tasks`
- `PATCH|DELETE /api/tasks/:taskId`

---

## Submission checklist

- [ ] Live URL (Railway)
- [ ] GitHub repo link
- [ ] This README (setup + deployment)
- [ ] **2–5 minute demo video** — record yourself: signup, create project, add member, create tasks, show dashboard, show member vs admin (you need two accounts or two browsers)

---

## Security note

Never commit `backend/.env` or real database passwords. Rotate credentials if they were shared publicly.
