/**
 * Express application.
 *
 * Exported as the default export and mounted by:
 *   - src/server.js        (local development: app.listen)
 *   - backend/api/index.js (Vercel serverless function)
 *
 * There is exactly one app instance per process, and it never calls listen()
 * itself, so the same code path is exercised locally and in production.
 */

import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import crypto from 'node:crypto'
import dotenv from 'dotenv'

import authRoutes from './routes/authRoutes.js'
import { testConnection, dbHint, DB_REASONS } from './config/db.js'
import { getDbConfig, getCorsOrigins, parseBool } from './config/env.js'

dotenv.config()

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)

/* ---------- Request id (traceable across Vercel logs) ---------- */
app.use((req, res, next) => {
  req.id = crypto.randomUUID()
  res.setHeader('X-Request-Id', req.id)
  next()
})

/* ---------- Security headers ---------- */
app.use(
  helmet({
    // The API is same-origin with the SPA today, but the SPA may be hosted
    // separately later - allow cross-origin reads of API responses.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    // JSON API: no HTML is served here, so CSP has nothing to protect.
    contentSecurityPolicy: false,
  })
)

/* ---------- CORS ---------- */
const allowedOrigins = getCorsOrigins()
const corsOptions =
  allowedOrigins === '*'
    ? // No allow-list configured: reflect the caller's origin so credentialed
      // requests work in development. Set CLIENT_ORIGIN in production.
      { origin: true, credentials: true }
    : { origin: allowedOrigins, credentials: true }

if (allowedOrigins === '*' && process.env.NODE_ENV === 'production') {
  console.warn(
    '[config] CLIENT_ORIGIN is not set - every origin is allowed. Set it to your frontend URL.'
  )
}
app.use(cors(corsOptions))

/* ---------- Body parsing ---------- */
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

/* ---------- Request logger (dev only) ---------- */
if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(req.method + ' ' + req.url + ' [' + req.id + ']')
    next()
  })
}

/* ---------- Health check ---------- */
app.get('/api/health', async (_req, res) => {
  const timestamp = new Date().toISOString()
  const { missing } = getDbConfig()

  if (missing.length > 0) {
    return res.status(503).json({
      ok: false,
      db: 'error',
      reason: DB_REASONS.NOT_CONFIGURED,
      message: 'Missing environment variable(s): ' + missing.join(', '),
      hint: dbHint(DB_REASONS.NOT_CONFIGURED),
      timestamp,
    })
  }

  const result = await testConnection()
  if (result.ok) {
    return res.json({ ok: true, db: 'connected', timestamp })
  }

  return res.status(503).json({
    ok: false,
    db: 'error',
    reason: result.reason,
    message: result.error,
    hint: dbHint(result.reason),
    timestamp,
  })
})

/* ---------- API index ---------- */
app.get('/api', (_req, res) => {
  res.json({
    name: 'StadiEcon API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: 'GET /api/health',
      register: 'POST /api/auth/register',
      login: 'POST /api/auth/login',
      me: 'GET /api/auth/me (protected)',
    },
  })
})

/* ---------- Routes ---------- */
app.use('/api/auth', authRoutes)

/* ---------- Diagnostics (opt-in only) ---------- */
// Disabled by default: the previous version of this endpoint was reachable
// by anyone and reported which environment variables were present. Turn it on
// temporarily with ENABLE_DEBUG_ENDPOINT=true when debugging a deployment.
if (parseBool(process.env.ENABLE_DEBUG_ENDPOINT, false)) {
  app.get('/api/debug', async (_req, res) => {
    const { missing, source } = getDbConfig()
    const report = {
      timestamp: new Date().toISOString(),
      env: {
        NODE_ENV: process.env.NODE_ENV || '(not set)',
        DATABASE_URL: process.env.DATABASE_URL ? 'set' : 'not set',
        DB_SOURCE: source,
        DB_HOST: process.env.DB_HOST ? 'set' : 'not set',
        DB_PORT: process.env.DB_PORT || '(default 4000)',
        DB_USER: process.env.DB_USER ? 'set' : 'not set',
        DB_PASSWORD: process.env.DB_PASSWORD ? 'set' : 'not set',
        DB_NAME: process.env.DB_NAME ? 'set' : 'not set',
        DB_SSL: process.env.DB_SSL || '(default true)',
        DB_SSL_CA: process.env.DB_SSL_CA || process.env.DB_SSL_CA_B64 ? 'set' : 'not set',
        JWT_SECRET: process.env.JWT_SECRET ? 'set' : 'not set',
        CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || '(any)',
      },
      db: { reachable: false, missing },
    }
    const result = await testConnection()
    report.db.reachable = result.ok
    if (!result.ok) {
      report.db.reason = result.reason
      report.db.error = result.error
      report.db.hint = dbHint(result.reason)
    }
    return res.json(report)
  })
}

/* ---------- 404 fallback ---------- */
app.use((_req, res) => {
  res.status(404).json({ message: 'Not found' })
})

/* ---------- Global error handler ---------- */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const reason = err?.code === 'DB_ENV_MISSING' ? DB_REASONS.NOT_CONFIGURED : null
  const status = reason ? 503 : 500
  console.error('[' + (req?.id || '-') + '] Unhandled error:', err)
  res.status(status).json({
    message: reason ? 'Service temporarily unavailable' : 'Internal server error',
    ...(reason && { reason, hint: dbHint(reason) }),
    requestId: req?.id,
    ...(process.env.NODE_ENV !== 'production' && { detail: err?.message }),
  })
})

export default app
