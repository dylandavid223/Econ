# StadiEcon

> **Where Kenyan athletes meet opportunity.**
> A Kenyan-native athlete marketplace + IoT performance platform.
> React + Vite frontend · Express + MySQL backend · JWT auth · Vercel-ready.

---

## What's in this repo

```
StadiEcon/
├── README.md                       ← you are here
├── vercel.json                     ← single-project deployment (services)
├── docs/
│   └── DEPLOY.md                   ← Vercel env vars, TiDB CA, troubleshooting
│
├── backend/                        ← Express API (Node 22, ESM)
│   ├── package.json
│   ├── .env.example
│   ├── api/index.js                ← Vercel serverless entry point
│   ├── db/
│   │   ├── schema.sql              ← run this once against your database
│   │   └── seed.sql                ← demo athletes, brands and devices
│   ├── scripts/
│   │   ├── check-env.js            ← npm run env:check
│   │   ├── db-setup.js             ← npm run db:setup / db:seed
│   │   └── smoke.js                ← npm run smoke (local or deployed URL)
│   ├── tests/                      ← node:test
│   └── src/
│       ├── app.js                  ← Express app (export default)
│       ├── server.js               ← local dev entry (app.listen)
│       ├── config/
│       │   ├── env.js              ← validated environment (DATABASE_URL or DB_*)
│       │   └── db.js               ← mysql2 pool + error classification
│       ├── controllers/authController.js
│       ├── middleware/authMiddleware.js
│       └── routes/authRoutes.js
│
└── frontend/my-react-app/          ← React 19 + Vite SPA
    ├── package.json
    ├── vite.config.js              ← dev proxy /api → :5000 + vitest config
    ├── vercel.json                 ← SPA rewrite (for standalone deploys)
    └── src/
        ├── main.tsx
        ├── App.tsx                 ← router, code splitting, error boundary
        ├── api/
        │   ├── client.ts           ← fetch client: timeout, auth, ApiError
        │   ├── errors.ts           ← ApiError + status messages
        │   ├── auth.ts             ← register / login / me
        │   ├── catalog.ts          ← the seam where public data arrives
        │   └── types.ts            ← shared response shapes
        ├── auth/session.ts         ← token storage (survives private mode)
        ├── components/
        │   ├── AsyncState.tsx      ← loading / error / empty states
        │   ├── ErrorBoundary.tsx   ← render-error recovery screen
        │   ├── Navbar.tsx
        │   ├── ProtectedRoute.tsx  ← session + role gate
        │   └── ScrollToTop.tsx
        ├── context/
        │   ├── AuthContext.tsx     ← session lifecycle
        │   └── ThemeContext.tsx
        ├── data/devices.ts         ← device catalog
        ├── hooks/useAsyncData.ts   ← loading / error / retry for a loader
        ├── pages/                  ← Home, Login, Register, Athletes,
        │                             Marketplace, AthleteProfile, Dashboard,
        │                             NotFound
        └── test/setup.ts
```

---

## Quick start (local dev)

You need **Node 20+** and a **MySQL-compatible database** (TiDB Cloud
Serverless is recommended — the free tier is plenty).

### 1. Database — create the schema

Sign up at https://tidbcloud.com (free), create a **Serverless** cluster,
then either paste `backend/db/schema.sql` into the **SQL Editor**, or run
it from your machine:

```bash
cd backend
cp .env.example .env        # then fill in your credentials
npm install
npm run db:setup            # creates the tables
npm run db:seed             # optional: demo data
```

From the cluster's **Connect** dialog grab the host, user, password and port
(4000 for Serverless). Put them in `backend/.env` — either as a single
`DATABASE_URL` or as the split `DB_*` variables.

### 2. Backend

```bash
cd backend
npm install
npm run env:check           # tells you exactly what is missing or wrong
npm run dev
```

```
Database connected
StadiEcon API running on http://localhost:5000
```

```bash
curl http://localhost:5000/api/health
# { "ok": true, "db": "connected", "timestamp": "..." }
```

### 3. Frontend

In a **second terminal**:

```bash
cd frontend/my-react-app
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/api/*` to
`localhost:5000`, so local development behaves exactly like production.

Try registering an account → you are redirected to `/dashboard`.

### 4. Checks

```bash
cd backend    && npm test      # 27 node:test cases
cd frontend   && npm test      # 23 vitest cases
cd frontend   && npm run build
cd frontend   && npm run lint
```

---

## Production deployment (Vercel)

**Read [docs/DEPLOY.md](docs/DEPLOY.md) — it is the source of truth for this
step.** The short version:

1. Import the repo into one Vercel project (Root Directory = repo root). The
   root `vercel.json` deploys the frontend and the API as two services of
   that project: `/api/*` → the Express backend, everything else → the
   Vite SPA.
2. Add the environment variables from `docs/DEPLOY.md` — **the API returns
   500 until they are set**, and `/api/health` says exactly which ones are
   missing.
3. Add the TiDB Cloud CA certificate (`DB_SSL_CA_B64`) if your cluster
   presents a TiDB-signed certificate.
4. Create the tables once (`npm run db:setup` or the SQL Editor).
5. Verify:

   ```bash
   curl https://<your-project>.vercel.app/api/health
   # { "ok": true, "db": "connected", "timestamp": "..." }

   cd backend
   node scripts/smoke.js https://<your-project>.vercel.app --register
   ```

The SPA fallback for deep links (`/marketplace`, `/login`, …) is handled by
the `rewrites` block inside the `frontend` service in the root
`vercel.json`. After deploying, check it:

```bash
curl -I https://<your-project>.vercel.app/marketplace   # expect 200 + text/html
```

---

## How auth works

| Endpoint                  | Method | Auth     | Body                                    | Returns                            |
|---------------------------|--------|----------|-----------------------------------------|------------------------------------|
| `/api/health`             | GET    | —        | —                                       | `{ ok, db, reason?, hint? }`      |
| `/api/auth/register`      | POST   | —        | `{ name, email, password, role }`       | `{ token, user }` (201)            |
| `/api/auth/login`         | POST   | —        | `{ email, password }`                   | `{ token, user }`                  |
| `/api/auth/me`            | GET    | Bearer   | —                                       | `{ user }`                         |

- `role` is `athlete` or `brand`.
- On register, the controller also inserts a matching row in
  `athlete_profiles` or `brand_profiles` (1:1).
- The JWT lives in `localStorage` under `stadiecon-token` and is attached
  by `src/api/client.ts`.
- On every page load, `AuthContext` calls `/api/auth/me` to verify the
  token is still valid; if it is not, the session is cleared.
- A 401 on a request that carried a token clears the session and notifies
  the app, which logs the user out everywhere at once.

### When something goes wrong

The API never answers a bare `500` for a database problem. It returns a
**reason code** and a **hint**:

| `reason`            | Meaning                                    | Fix                                        |
|----------------------|--------------------------------------------|--------------------------------------------|
| `db_not_configured` | Environment variables missing in Vercel   | Add them, then redeploy                    |
| `db_unreachable`    | Host/port wrong or the cluster is down     | Check `DB_HOST`/`DB_PORT`                 |
| `db_tls_error`      | Certificate could not be verified          | Set `DB_SSL_CA_B64`                         |
| `db_access_denied`  | Wrong user or password                     | Recopy the credentials                     |
| `db_schema_missing` | Tables do not exist                        | Run `npm run db:setup`                      |
| `jwt_not_configured`| `JWT_SECRET` missing or too short         | Set a 32+ character secret                 |

Full troubleshooting guide: [docs/DEPLOY.md](docs/DEPLOY.md).

---

## Frontend architecture

- **One HTTP client.** `src/api/client.ts` owns the base URL, the session
  token, a 15 second timeout and the error shape. Every failure becomes an
  `ApiError` with `status`, `reason` and `hint` — never a raw
  `TypeError: Failed to fetch`.
- **One data seam.** `src/api/catalog.ts` is where public data enters the
  app. When the backend grows `/api/athletes` and `/api/devices`, only
  that file changes.
- **Explicit states.** `useAsyncData` + `src/components/AsyncState.tsx`
  give every page the same loading, error (with retry) and empty states.
- **Nothing crashes silently.** `ErrorBoundary` catches render errors and
  shows a recovery screen; `ProtectedRoute` shows a checking state instead
  of bouncing a signed-in user to `/login`; unknown URLs render a 404 page.
- **Small first paint.** Every page is code-split with `React.lazy`, so
  the landing route ships ~86 kB gzipped instead of the whole app.
- **Tested.** 23 vitest cases cover the client, the session lifecycle, the
  route guard, the error boundary and the async hook.
- **Typed.** The whole frontend is TypeScript in strict mode
  (`strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`). The
  API contract lives in `src/api/types.ts`, so a backend change breaks the
  build instead of the browser.

---

## Tech choices and why

| Choice                | Why                                                                                  |
|-----------------------|--------------------------------------------------------------------------------------|
| **mysql2/promise**    | Battle-tested on Vercel serverless. No driver-adapter version churn (Prisma + TiDB Cloud adapter caused `ETARGET` and `invalid_function_runtime` errors during earlier build attempts). |
| **Connection pool**   | Created once and cached on `globalThis` so a warm Vercel instance reuses it. `connectionLimit: 5` keeps it serverless-safe. |
| **TLS required**      | `ssl: { rejectUnauthorized: true }` whenever `DB_SSL=true` — TiDB Cloud Serverless requires TLS, and the CA can be supplied with `DB_SSL_CA_B64`. |
| **Validated env**     | `src/config/env.js` is the only place that reads `process.env`. It reports what is missing by name, never by value. |
| **Reason codes**      | Database failures map to `db_*` reasons so the client can explain the problem instead of showing "something went wrong". |
| **`export default app`** | The only thing Vercel needs from an Express app — never call `app.listen()` in `app.js`. `server.js` does that for local dev only. |
| **fetch over axios**  | One small client with a timeout, one error type and no extra dependency. |
| **Vitest + Testing Library** | Tests the behaviour the user sees, with the same setup as production. |
| **TypeScript (strict)** | The API contract is checked at build time, not at runtime in a browser. |
| **`crypto.randomUUID()`** | Native in Node 20+. No `uuid` dependency needed. |

---

## Scripts

| Command                     | Where                | What it does                                  |
|-----------------------------|----------------------|-----------------------------------------------|
| `npm run dev`               | backend              | API on :5000 with a database check on boot    |
| `npm test`                  | backend              | node:test suite (27 cases)                    |
| `npm run env:check`         | backend              | Report missing env vars, then ping the DB     |
| `npm run db:setup`          | backend              | Create the schema                             |
| `npm run db:seed`           | backend              | Create the schema + demo data                 |
| `node scripts/smoke.js URL`  | backend              | End-to-end smoke test against a deployment    |
| `npm run dev`               | frontend             | Vite dev server (proxies /api → :5000)        |
| `npm test`                  | frontend             | Vitest suite (23 cases)                       |
| `npm run typecheck`         | frontend             | `tsc --noEmit` in strict mode                 |
| `npm run build`             | frontend             | Production build                              |
| `npm run lint`              | frontend             | oxlint                                        |
# Econ
