# Deploying the StadiEcon API to Vercel

Everything in this document is about one thing: **the API needs six environment
variables, and the Vercel project currently has none of them.** That is the
entire reason registration and login return HTTP 500.

---

## 1. What was broken

Live evidence from the deployed project (before this fix):

```json
GET /api/debug
{
  "env": {
    "DB_HOST": "MISSING",
    "DB_USER": "MISSING",
    "DB_PASSWORD": "MISSING",
    "DB_NAME": "MISSING",
    "DB_SSL": "MISSING",
    "JWT_SECRET": "MISSING"
  },
  "db": { "reachable": false }
}
```

Every request that touches the database therefore threw, and the old code
answered with a bare `500 {"message":"Registration failed"}` - which tells you
nothing. The API now answers with a **reason code and a fix**:

```json
POST /api/auth/register
503 {
  "message": "Registration failed",
  "reason": "db_not_configured",
  "hint": "Database environment variables are not set. Add DATABASE_URL (or DB_HOST/DB_USER/DB_PASSWORD/DB_NAME) to your Vercel project - see docs/DEPLOY.md."
}
```

---

## 2. Set the environment variables

Vercel Dashboard -> your project -> **Settings** -> **Environment Variables**.
Add these for **Production** (and Preview, if you use it).

### Required

| Variable | Example | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `mysql://USER:PASSWORD@gateway01.us-east-1.prod.aws.tidbcloud.com:4000/stadiecon?sslaccept=strict` | **Option A.** One variable, exactly as TiDB Cloud shows it. Encode `@` as `%40` and `:` as `%3A` in the password. |
| `JWT_SECRET` | `9fK2...` (32+ chars) | **Required.** Generate one below. |
| `DB_SSL_CA_B64` | `LS0tLS1CRUdJTi...` | TiDB Cloud Serverless CA, base64. See section 3. |

### Required only if you do not use `DATABASE_URL`

| Variable | Example |
| --- | --- |
| `DB_HOST` | `gateway01.us-east-1.prod.aws.tidbcloud.com` |
| `DB_PORT` | `4000` |
| `DB_USER` | your TiDB user |
| `DB_PASSWORD` | your TiDB password |
| `DB_NAME` | `stadiecon` |

### Recommended

| Variable | Example | Why |
| --- | --- | --- |
| `CLIENT_ORIGIN` | `https://stadiecon-five.vercel.app` | Restricts CORS to your frontend. Unset means any origin is allowed. |
| `NODE_ENV` | `production` | Vercel sets this automatically. |
| `DB_SSL` | `true` | Keep TLS on. |
| `DB_SSL_REJECT_UNAUTHORIZED` | `true` | Keep certificate verification on. Only set `false` while debugging. |

### Generate a JWT secret

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

---

## 3. TiDB Cloud Serverless and the CA certificate

TiDB Cloud Serverless signs its certificate with TiDB's own CA, which is
**not** in Node's trust store. With verification on (the correct setting) the
connection fails with:

```
unable to verify the first certificate
```

Fix it by adding the CA as an environment variable:

1. TiDB Cloud -> your cluster -> **Connect** -> download the CA certificate
   (a `.pem` file).
2. Base64-encode it - one line, no line breaks:

   ```bash
   base64 -w0 tidb-ca.pem                          # Linux
   base64 -i tidb-ca.pem                           # macOS
   powershell -c "[Convert]::ToBase64String([IO.File]::ReadAllBytes('tidb-ca.pem'))"   # Windows
   ```

3. Paste the result into `DB_SSL_CA_B64` in Vercel and redeploy.

The API also accepts `DB_SSL_CA` (raw PEM) and `DB_SSL_CA_FILE` (path to a
bundled PEM file) if you prefer those.

If your cluster presents a publicly trusted certificate you can leave
`DB_SSL_CA_B64` unset - the connection will work, but you will only know for
sure once `/api/health` reports `"db": "connected"`.

---

## 4. Create the tables (once)

The schema lives in `backend/db/schema.sql`. Run it either way:

**A. From your machine** (needs the same env vars locally):

```bash
cd backend
cp .env.example .env      # then fill it in
npm run db:setup          # schema only
npm run db:seed           # schema + demo athletes, brands and devices
```

**B. In TiDB Cloud** -> your cluster -> **SQL Editor** -> paste
`backend/db/schema.sql` -> Run.

If the tables are missing the API says so instead of failing obscurely:

```json
{ "reason": "db_schema_missing",
  "hint": "The database is reachable but the tables are missing. Run backend/db/schema.sql against your database once." }
```

---

## 5. Verify

```bash
# 1. Health check - this is the one that matters
curl https://<your-project>.vercel.app/api/health
# {"ok":true,"db":"connected","timestamp":"..."}

# 2. Full smoke test against the deployment
cd backend
node scripts/smoke.js https://<your-project>.vercel.app
node scripts/smoke.js https://<your-project>.vercel.app --register   # also creates a test account
```

---

## 6. Troubleshooting

| `reason` | What it means | Fix |
| --- | --- | --- |
| `db_not_configured` | An environment variable is missing in Vercel | Section 2. Redeploy after adding them. |
| `db_unreachable` | Host/port wrong, cluster paused, or IP not allowed | Check `DB_HOST`/`DB_PORT`, confirm the cluster is running. |
| `db_tls_error` | Certificate could not be verified | Section 3 - add `DB_SSL_CA_B64`. |
| `db_access_denied` | Wrong user or password | Recopy the credentials from TiDB Cloud. |
| `db_schema_missing` | Tables do not exist | Section 4. |
| `jwt_not_configured` | `JWT_SECRET` is missing or shorter than 32 chars | Section 2. |

Useful extras:

```bash
npm run env:check                  # checks your local .env
ENABLE_DEBUG_ENDPOINT=true node scripts/smoke.js https://<your-project>.vercel.app
```

The `/api/debug` endpoint now only exists when `ENABLE_DEBUG_ENDPOINT=true`
is set. The old version was reachable by anyone and reported which
environment variables were present - it has been locked down.

---

## 7. Vercel project checklist

- [ ] Root Directory: repository root (the deployment uses the `services`
      block in the root `vercel.json` to build `frontend/my-react-app/` and
      serve `backend/` under `/api`).
- [ ] Node.js: 22.x for the backend (see `backend/package.json` engines).
- [ ] Environment variables added for Production **and** Preview.
- [ ] Redeploy after adding variables - Vercel only injects them at build and
      runtime, so an existing deployment keeps the old (empty) values.

---

## 8. Rolling back

Every change in this repository is a normal commit. To undo the deployment
fix:

```bash
git revert <commit>
```
