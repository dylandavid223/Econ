/**
 * MySQL/TiDB connection layer (mysql2, promise API).
 *
 * The pool is created lazily and cached on globalThis so a warm Vercel
 * serverless instance reuses it across invocations instead of opening a new
 * connection per request. A cold instance creates exactly one pool.
 */

import mysql from 'mysql2/promise'
import { getDbConfig, resolveSsl } from './env.js'

const POOL_KEY = Symbol.for('stadiecon.mysql.pool')

/**
 * Reason codes for every database failure mode we can detect. They are
 * returned to clients as "reason" and map to a human-readable hint, so the
 * frontend can show something actionable instead of "Registration failed".
 */
export const DB_REASONS = {
  NOT_CONFIGURED: 'db_not_configured',
  SCHEMA_MISSING: 'db_schema_missing',
  ACCESS_DENIED: 'db_access_denied',
  UNREACHABLE: 'db_unreachable',
  TLS_ERROR: 'db_tls_error',
  UNKNOWN: 'db_error',
}

export const DB_REASON_HINTS = {
  [DB_REASONS.NOT_CONFIGURED]:
    'Database environment variables are not set. Add DATABASE_URL (or DB_HOST/DB_USER/DB_PASSWORD/DB_NAME) to your Vercel project - see docs/DEPLOY.md.',
  [DB_REASONS.SCHEMA_MISSING]:
    'The database is reachable but the tables are missing. Run backend/db/schema.sql against your database once.',
  [DB_REASONS.ACCESS_DENIED]:
    'The database rejected these credentials. Check DB_USER / DB_PASSWORD (and DATABASE_URL) for typos.',
  [DB_REASONS.UNREACHABLE]:
    'Could not reach the database host. Check DB_HOST / DB_PORT, and that the cluster is running and allows your connection.',
  [DB_REASONS.TLS_ERROR]:
    'The TLS handshake with the database failed. TiDB Cloud Serverless needs its CA certificate: set DB_SSL_CA_B64 to the base64 of the downloaded CA PEM - see docs/DEPLOY.md.',
  [DB_REASONS.UNKNOWN]:
    'The database returned an unexpected error. Check the server logs for the full stack trace.',
}

const UNREACHABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
  'PROTOCOL_SEQUENCE_TIMEOUT',
])

/**
 * Map a driver error onto one of DB_REASONS.
 */
export function classifyDbError(err) {
  const code = err?.code || ''
  const message = String(err?.message || '')

  if (code === 'DB_ENV_MISSING') return DB_REASONS.NOT_CONFIGURED
  if (code === 'ER_NO_SUCH_TABLE' || code === 'ER_BAD_TABLE_ERROR') {
    return DB_REASONS.SCHEMA_MISSING
  }
  if (
    code === 'ER_ACCESS_DENIED_ERROR' ||
    code === 'ER_DBACCESS_DENIED_ERROR' ||
    code === 'ER_ACCESS_DENIED_NO_PASSWORD_ERROR'
  ) {
    return DB_REASONS.ACCESS_DENIED
  }
  if (UNREACHABLE_CODES.has(code)) return DB_REASONS.UNREACHABLE
  if (
    /certificate|ssl|tls|self.signed|unable to verify|EPROTO|CERT_/i.test(message) ||
    [
      'EPROTO',
      'CERT_HAS_EXPIRED',
      'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
      'HANDSHAKE_NO_SSL_SUPPORT',
      'PROTOCOL_SSL_HANDSHAKE_ERROR',
    ].includes(code)
  ) {
    return DB_REASONS.TLS_ERROR
  }
  return DB_REASONS.UNKNOWN
}

/** The human-readable hint for a reason code. */
export function dbHint(reason) {
  return DB_REASON_HINTS[reason] || DB_REASON_HINTS[DB_REASONS.UNKNOWN]
}

/**
 * Get (or lazily create) the shared connection pool.
 * Throws a DB_ENV_MISSING error when the environment is not configured.
 */
export function getPool() {
  if (globalThis[POOL_KEY]) return globalThis[POOL_KEY]

  const { config, missing } = getDbConfig()
  if (missing.length > 0 || !config) {
    const err = new Error(
      'Database is not configured. Missing environment variable(s): ' + missing.join(', ')
    )
    err.code = 'DB_ENV_MISSING'
    throw err
  }

  const pool = mysql.createPool({
    ...config,
    waitForConnections: true,
    // Keep this low on serverless: every function instance owns its own pool.
    connectionLimit: Number(process.env.DB_POOL_SIZE || 5),
    queueLimit: 0,
    connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT_MS || 10000),
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    // Store and return timestamps in UTC.
    timezone: 'Z',
    ...resolveSsl(),
  })

  globalThis[POOL_KEY] = pool
  return pool
}

/**
 * Run a parameterised query. Always use "?" placeholders - never string
 * concatenation - so user input cannot alter the statement.
 */
export async function query(sql, params = []) {
  const pool = getPool()
  const [rows] = await pool.execute(sql, params)
  return rows
}

/**
 * Ping the database.
 * Returns { ok, reason?, error?, code? } - never throws.
 */
export async function testConnection() {
  try {
    const rows = await query('SELECT 1 AS ok')
    const ok = Array.isArray(rows) && rows.length > 0 && Number(rows[0].ok) === 1
    return ok
      ? { ok: true }
      : {
          ok: false,
          reason: DB_REASONS.UNKNOWN,
          error: 'Unexpected response to health check query',
        }
  } catch (err) {
    return {
      ok: false,
      reason: classifyDbError(err),
      error: err.message,
      code: err.code,
    }
  }
}

/** Close the pool (used by scripts and tests). */
export async function closePool() {
  const pool = globalThis[POOL_KEY]
  if (pool) {
    await pool.end()
    delete globalThis[POOL_KEY]
  }
}
